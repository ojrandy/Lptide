"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { sqlite } from "@/db";
import bcrypt from "bcryptjs";
import { after } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { sendStoreNotice } from "@/lib/email";
import { detailRows, FIELD_LABELS, missingFields } from "@/lib/payments";
import { getSettings } from "@/lib/queries/settings";
import { clientIp, failures, recordFailure } from "@/lib/rate-limit";
import { paymentFieldsSchema, settingsSchema, type PaymentFields, type PaymentMethod, type SettingKey } from "@/lib/settings-schema";
import type { FormState } from "./auth";

// Settings mutations: requireAdmin() → Zod (shared settings schema) → upsert → updateTag("settings").

function put<K extends SettingKey>(key: K, value: z.infer<(typeof settingsSchema.shape)[K]>) {
  sqlite
    .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
    .run(key, JSON.stringify(value));
}

const bool = (v: FormDataEntryValue | null) => v === "on" || v === "true";
const str = (form: FormData, k: string) => String(form.get(k) ?? "").trim();
const toCents = (v: string) => (/^\d{1,7}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN);
/** CRLF / CR line breaks → LF. */
const lf = (v: string) => v.replace(/\r\n?/g, "\n");
const firstIssue =(e: z.ZodError) => `${e.issues[0]?.path.join(".") || "value"}: ${e.issues[0]?.message}`;

function saved(message = "Saved."): FormState {
  updateTag("settings");
  return { ok: message };
}

export async function saveAnnouncement(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const p = settingsSchema.shape.announcement.safeParse({ enabled: bool(form.get("enabled")), title: str(form, "title"), text: str(form, "text") });
  if (!p.success) return { error: firstIssue(p.error) };
  put("announcement", p.data);
  return saved("Announcement saved.");
}

export async function saveCheckout(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const p = settingsSchema.shape.checkout.safeParse({
    handlingPercent: Number(str(form, "handlingPercent")),
    minimumOrderCents: toCents(str(form, "minimum") || "0"),
    paymentNote: str(form, "paymentNote"),
  });
  if (!p.success) return { error: firstIssue(p.error) };
  put("checkout", p.data);
  return saved("Checkout rules saved.");
}

export async function saveContacts(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const contact = settingsSchema.shape.contact.safeParse({
    email: str(form, "email"),
    phone: str(form, "phone"),
    telegram: str(form, "telegram"),
    telegramAdmins: str(form, "telegramAdmins").split(/[\s,]+/).filter(Boolean),
    whatsapp: str(form, "whatsapp"),
  });
  if (!contact.success) return { error: firstIssue(contact.error) };
  const inbox = z.string().trim().email("Store inbox must be an email address.").max(200).safeParse(str(form, "storeInbox"));
  if (!inbox.success) return { error: inbox.error.issues[0]?.message };
  if (contact.data.email && !z.string().email().safeParse(contact.data.email).success) return { error: "Support email must be an email address." };
  for (const url of [contact.data.telegram, contact.data.whatsapp])
    if (url && !/^https:\/\//.test(url)) return { error: "Telegram and WhatsApp links must start with https://" };
  put("contact", contact.data);
  put("storeInbox", inbox.data);
  return saved("Contacts saved.");
}

export async function saveHotProducts(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const skus = str(form, "skus").split(/[\s,]+/).filter(Boolean).slice(0, 50);
  const find = sqlite.prepare("SELECT id FROM products WHERE upper(sku) = upper(?)");
  const ids: number[] = [];
  const unknown: string[] = [];
  for (const sku of skus) {
    const row = find.get(sku) as { id: number } | undefined;
    if (row) ids.push(row.id);
    else unknown.push(sku);
  }
  if (unknown.length) return { error: `Unknown SKU: ${unknown.join(", ")}` };
  put("hotProducts", [...new Set(ids)]);
  updateTag("products");
  return saved("Home hot products saved.");
}

/** Warehouse: display name, tagline, active, low-stock threshold. Shipping fees live in /admin/shipping/ (v2). */
export async function saveWarehouse(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const code = str(form, "code").toUpperCase();
  if (!sqlite.prepare("SELECT 1 FROM warehouses WHERE code = ?").get(code)) return { error: "Unknown warehouse." };
  const name = str(form, "name");
  const tagline = str(form, "tagline");
  if (name.length < 2 || name.length > 80 || tagline.length > 120) return { error: "Name 2–80 characters, tagline up to 120." };
  const threshold = Number(str(form, "lowStockThreshold") || "5");
  if (!Number.isInteger(threshold) || threshold < 0 || threshold > 10_000) return { error: "Low-stock threshold: a whole number 0–10000." };
  sqlite
    .prepare("UPDATE warehouses SET name = ?, tagline = ?, active = ?, lowStockThreshold = ? WHERE code = ?")
    .run(name, tagline, bool(form.get("active")) ? 1 : 0, threshold, code);
  updateTag("products");
  return saved(`${name} saved.`);
}

/** Payment methods (docs/10 V5): one row per method; a row with an empty label is dropped. */
/**
 * Payment methods (docs/10 v2.1 P2, P7, P10). Rows are posted as pm-{i}-{field}. Saving asks for the admin password
 * again, logs every changed or removed method in payment_method_changes and emails the store inbox the old → new values,
 * because a swapped wallet address would quietly divert payments.
 */
export async function savePaymentMethods(_prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const ip = await clientIp();
  const failKey = `pm-password:${admin.id}:${ip}`;
  if (failures(failKey, 15 * 60_000) >= 5) return { error: "Too many wrong passwords. Wait 15 minutes and try again." };
  const hash = (sqlite.prepare("SELECT passwordHash FROM admins WHERE id = ?").get(admin.id) as { passwordHash: string }).passwordHash;
  if (!(await bcrypt.compare(String(form.get("currentPassword") ?? ""), hash))) {
    recordFailure(failKey);
    return { error: "Enter your admin password to save payment details." };
  }

  const count = Math.min(Number(form.get("pmCount") ?? 0) || 0, 11);
  const rows = [];
  for (let i = 0; i < count; i++) {
    const f = (k: string) => str(form, `pm-${i}-${k}`);
    if (!f("label")) continue; // cleared label = removed
    rows.push({
      id: f("id").toLowerCase(),
      type: f("type"),
      label: f("label"),
      instructions: lf(f("instructions")), // browsers post textarea line breaks as CRLF
      enabled: bool(form.get(`pm-${i}-enabled`)),
      adjustPercent: Number(f("adjust") || "0"),
      fields: Object.fromEntries(Object.keys(paymentFieldsSchema.shape).map((k) => [k, f(`f-${k}`)])),
    });
  }
  const p = settingsSchema.shape.paymentMethods.safeParse(rows);
  if (!p.success) return { error: firstIssue(p.error) };
  const methods = p.data;
  if (new Set(methods.map((m) => m.id)).size !== methods.length) return { error: "Each method needs its own id." };
  for (const m of methods) {
    const missing = missingFields(m);
    if (missing.length) return { error: `${m.label}: fill in ${missing.join(", ")}.` };
    if (m.type === "crypto" && /\s/.test(m.fields.address)) return { error: `${m.label}: the wallet address cannot contain spaces.` };
  }
  if (!methods.some((m) => m.enabled)) return { error: "Keep at least one method enabled, or customers cannot check out." };

  // Compare with what is stored now (read directly, not through the settings cache).
  const storedRow = sqlite.prepare("SELECT value FROM settings WHERE key = 'paymentMethods'").get() as { value: string } | undefined;
  const stored = settingsSchema.shape.paymentMethods.safeParse(storedRow ? JSON.parse(storedRow.value) : []);
  const before = new Map((stored.success ? stored.data : []).map((m) => [m.id, m]));
  const now = Date.now();
  const comparable = (m: PaymentMethod) => JSON.stringify([m.type, m.label, m.fields, lf(m.instructions).trim(), m.enabled, m.adjustPercent]);
  const changes: { id: string; before: PaymentMethod | null; after: PaymentMethod | null }[] = [];
  const next = methods.map((m) => {
    const old = before.get(m.id);
    if (old && comparable(old) === comparable(m)) return { ...m, updatedAt: old.updatedAt, updatedBy: old.updatedBy };
    const saved = { ...m, updatedAt: now, updatedBy: admin.email };
    changes.push({ id: m.id, before: old ?? null, after: saved });
    return saved;
  });
  for (const [id, old] of before) if (!methods.some((m) => m.id === id)) changes.push({ id, before: old, after: null });
  if (changes.length === 0) return { ok: "No changes." };

  sqlite.exec("BEGIN IMMEDIATE");
  try {
    put("paymentMethods", next);
    const log = sqlite.prepare("INSERT INTO payment_method_changes (methodId, adminId, adminEmail, before, after, createdAt) VALUES (?, ?, ?, ?, ?, ?)");
    for (const c of changes) log.run(c.id, admin.id, admin.email, c.before ? JSON.stringify(c.before) : null, c.after ? JSON.stringify(c.after) : null, now);
    sqlite.exec("COMMIT");
  } catch (err) {
    sqlite.exec("ROLLBACK");
    console.error("[settings] payment methods", err);
    return { error: "Could not save the payment methods." };
  }

  const { storeInbox, contact } = await getSettings();
  const site = process.env.SITE_URL ?? "https://lppeptide.co";
  const lines = changes.map((c) => describeChange(c.before, c.after));
  after(() =>
    sendStoreNotice(
      storeInbox || contact.email,
      "Payment details were changed",
      [
        `${admin.email} changed the payment methods on ${new Date(now).toUTCString()} from IP ${ip}.`,
        ...lines,
        "If you did not make this change, sign in, restore the correct details and change the admin password at once.",
      ],
      `${site}/admin/settings/`,
    ),
  );
  return saved(`Payment methods saved. ${changes.length} change${changes.length > 1 ? "s" : ""} logged and emailed to the store inbox.`);
}

/** One paragraph per changed method: what was added, removed or changed (old → new). */
function describeChange(before: PaymentMethod | null, after: PaymentMethod | null): string {
  if (!before && after) return `Added "${after.label}" (${after.type}): ${detailRows(after).map((r) => `${r.label} ${r.value}`).join(", ") || "text only"}.`;
  if (before && !after) return `Removed "${before.label}".`;
  const b = before!;
  const a = after!;
  const diffs: string[] = [];
  if (b.label !== a.label) diffs.push(`label "${b.label}" → "${a.label}"`);
  if (b.type !== a.type) diffs.push(`type ${b.type} → ${a.type}`);
  if (b.enabled !== a.enabled) diffs.push(a.enabled ? "turned on" : "turned off");
  if (b.adjustPercent !== a.adjustPercent) diffs.push(`discount/fee ${b.adjustPercent}% → ${a.adjustPercent}%`);
  for (const k of Object.keys(FIELD_LABELS) as (keyof PaymentFields)[])
    if (b.fields[k] !== a.fields[k]) diffs.push(`${FIELD_LABELS[k]} "${b.fields[k] || "(empty)"}" → "${a.fields[k] || "(empty)"}"`);
  if (b.instructions !== a.instructions) diffs.push("instructions text changed");
  return `"${a.label}": ${diffs.join("; ")}.`;
}

/** Carriers: one per line, "code | Name | https://…{number}…". */
export async function saveCarriers(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const rows = str(form, "carriers")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split("|").map((x) => x.trim()));
  if (rows.some((r) => r.length !== 3)) return { error: 'Each line: code | Name | https://…{number}' };
  const p = settingsSchema.shape.carriers.safeParse(rows.map(([code, name, trackingUrl]) => ({ code: code.toLowerCase(), name, trackingUrl })));
  if (!p.success) return { error: firstIssue(p.error) };
  put("carriers", p.data);
  return saved("Carriers saved.");
}
