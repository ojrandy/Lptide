"use server";

import { unlink } from "node:fs/promises";
import { join } from "node:path";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { sqlite } from "@/db";
import { formLocale, localePath } from "@/i18n/config";
import { MESSAGES, translator } from "@/i18n/translate";
import { sendStoreNotice } from "@/lib/email";
import { orderPath, verifyOrderToken } from "@/lib/order-token";
import { PROOF_LIMITS } from "@/lib/payments";
import { getSettings } from "@/lib/queries/settings";
import { allow, clientIp } from "@/lib/rate-limit";
import { privateDir, saveUpload } from "@/lib/uploads";

// Customer proof of payment (docs/10 v2.1 P1, P8). Access = the order page token. The upload moves the order to
// PAYMENT_SUBMITTED and nothing more: only an admin approval marks it PAID.

export type ProofState = { error?: string };

const schema = z.object({
  number: z.string().regex(/^LP-\d{4}-[A-Z0-9]{4,8}$/),
  t: z.string().max(64),
  txRef: z.string().trim().max(200).default(""),
});

export async function submitPaymentProof(_prev: ProofState, form: FormData): Promise<ProofState> {
  const locale = formLocale(form);
  const t = translator(MESSAGES[locale]);
  const p = schema.safeParse({
    number: String(form.get("number") ?? "").toUpperCase(),
    t: String(form.get("t") ?? ""),
    txRef: String(form.get("txRef") ?? ""),
  });
  if (!p.success || !verifyOrderToken(p.data.number, p.data.t)) return { error: t("order.proof.errLink") };
  const { number, txRef } = p.data;

  const ip = await clientIp();
  if (!allow(`proof:${ip}`, 10, 60 * 60_000) || !allow(`proof-order:${number}`, 5, 60 * 60_000))
    return { error: t("order.proof.errRate") };

  const files = form.getAll("proof").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return { error: t("order.proof.errNone") };
  if (files.length > PROOF_LIMITS.files) return { error: t("order.proof.errCount", { n: PROOF_LIMITS.files }) };
  if (files.reduce((n, f) => n + f.size, 0) > PROOF_LIMITS.totalBytes) return { error: t("order.proof.errSize") };

  const order = sqlite.prepare("SELECT id, status FROM orders WHERE number = ?").get(number) as { id: number; status: string } | undefined;
  if (!order) return { error: t("order.proof.errLink") };
  if (order.status !== "PENDING_PAYMENT") return { error: t("order.proof.errState") };

  // Same checks as admin uploads: type allow-list, MIME + file signature, ≤ 5 MB each, random names, PRIVATE_DIR.
  const names: string[] = [];
  const cleanUp = () => Promise.all(names.map((n) => unlink(join(/*turbopackIgnore: true*/ privateDir(), "payment-proofs", n)).catch(() => {})));
  for (const f of files) {
    const saved = await saveUpload(f, "payment-proofs", ["jpg", "png", "webp", "pdf"]);
    if ("error" in saved) {
      await cleanUp();
      return { error: t("order.proof.errFile", { name: f.name.slice(0, 80) }) };
    }
    names.push(saved.name);
  }

  sqlite.exec("BEGIN IMMEDIATE");
  try {
    const row = sqlite.prepare("SELECT status FROM orders WHERE id = ?").get(order.id) as { status: string };
    if (row.status !== "PENDING_PAYMENT") throw new Error("state");
    const now = Date.now();
    sqlite
      .prepare("INSERT INTO payment_submissions (orderId, files, txRef, ip, status, createdAt) VALUES (?, ?, ?, ?, 'PENDING', ?)")
      .run(order.id, JSON.stringify(names), txRef, ip, now);
    sqlite.prepare("UPDATE orders SET status = 'PAYMENT_SUBMITTED', updatedAt = ? WHERE id = ?").run(now, order.id);
    sqlite
      .prepare("INSERT INTO order_events (orderId, fromStatus, toStatus, note, createdAt) VALUES (?, 'PENDING_PAYMENT', 'PAYMENT_SUBMITTED', ?, ?)")
      .run(order.id, `Proof of payment uploaded by the customer (${names.length} file${names.length > 1 ? "s" : ""})${txRef ? ` · ${txRef}` : ""}`, now);
    sqlite.exec("COMMIT");
  } catch {
    sqlite.exec("ROLLBACK");
    await cleanUp();
    return { error: t("order.proof.errState") };
  }

  const { storeInbox, contact } = await getSettings();
  const site = process.env.SITE_URL ?? "https://lppeptide.co";
  after(() =>
    sendStoreNotice(
      storeInbox || contact.email,
      `Payment proof to check: order ${number}`,
      [
        `The customer uploaded ${names.length} proof file${names.length > 1 ? "s" : ""} for order ${number}.${txRef ? ` Transaction / reference: ${txRef}.` : ""}`,
        "Check the wallet or bank account before approving: a screenshot alone is not proof of payment.",
      ],
      `${site}/admin/orders/${order.id}/`,
    ),
  );
  redirect(localePath(locale, orderPath(number)));
}
