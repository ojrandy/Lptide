"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { sqlite } from "@/db";
import { ORDER_STATUSES, type OrderStatus } from "@/db/schema";
import { orderEmailData, TRANSITIONS } from "@/lib/admin/orders";
import { requireAdmin } from "@/lib/auth";
import { earnCommissionSync, voidCommissionSync } from "@/lib/affiliate";
import { sendLowStockAlert, sendNewOrderToStore, sendOrderConfirmation, sendOrderShipped, sendPaymentConfirmed, sendProofRejected } from "@/lib/email";
import { recordEmailFailure, restoreStockSync, stockShortSync, takeStockSync, type LowStock } from "@/lib/orders";
import { parseSnapshot, paymentText, REJECT_REASONS } from "@/lib/payments";
import { saveUpload } from "@/lib/uploads";
import { getSettings } from "@/lib/queries/settings";
import type { Settings } from "@/lib/settings-schema";
import type { FormState } from "./auth";

const statusSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  to: z.enum(ORDER_STATUSES),
  carrier: z.string().trim().max(60).default(""),
  trackingNumber: z
    .string()
    .trim()
    .max(80)
    .regex(/^[A-Za-z0-9 -]*$/, "Tracking number: letters, digits, spaces and dashes only.")
    .default(""),
  note: z.string().trim().max(500).default(""),
});

/**
 * Moves an order along the state machine (doc 04).
 *   PAID       optional proof file (private) + note; sets paidAt; takes counted stock; earns the affiliate commission;
 *              emails the customer (for payments confirmed outside the proof upload; uploads use approvePayment)
 *   SHIPPED    needs a carrier from the settings list + tracking number; emails the customer with the tracking link
 *   CANCELLED  returns counted stock and voids an unpaid affiliate commission
 */
export async function updateOrderStatus(_prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = statusSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the fields." };
  const { orderId, to, carrier, trackingNumber, note } = parsed.data;
  const settings = await getSettings();
  if (to === "SHIPPED" && (!carrier || !trackingNumber)) return { error: "Shipping needs the carrier and the tracking number." };
  if (to === "SHIPPED" && !settings.carriers.some((c) => c.name === carrier)) return { error: "Choose a carrier from the list (Settings → Carriers)." };

  // Proof of payment (docs/10 V9): stored before the transaction; a failed check stops the status change.
  let proof: string | null = null;
  const file = form.get("proof");
  if (to === "PAID" && file instanceof File && file.size > 0) {
    const saved = await saveUpload(file, "payment-proofs", ["jpg", "png", "webp", "pdf"]);
    if ("error" in saved) return { error: `Proof file: ${saved.error}` };
    proof = saved.name;
  }
  let commission: number | null = null;
  let voided = false;
  let lowStock: LowStock[] = [];

  sqlite.exec("BEGIN IMMEDIATE");
  try {
    const row = sqlite.prepare("SELECT status FROM orders WHERE id = ?").get(orderId) as { status: OrderStatus } | undefined;
    if (!row) throw new Error("Order not found.");
    if (!TRANSITIONS[row.status].includes(to)) throw new Error(`An order that is ${row.status} cannot move to ${to}.`);
    const now = Date.now();
    if (to === "SHIPPED")
      sqlite
        .prepare("UPDATE orders SET status = ?, carrier = ?, trackingNumber = ?, updatedAt = ? WHERE id = ?")
        .run(to, carrier, trackingNumber, now, orderId);
    else if (to === "PAID")
      sqlite
        .prepare("UPDATE orders SET status = ?, paidAt = ?, paymentProof = coalesce(?, paymentProof), updatedAt = ? WHERE id = ?")
        .run(to, now, proof, now, orderId);
    else sqlite.prepare("UPDATE orders SET status = ?, updatedAt = ? WHERE id = ?").run(to, now, orderId);
    if (to === "PAID") {
      lowStock = takeStockSync(orderId);
      commission = earnCommissionSync(orderId);
    }
    if (to === "CANCELLED") {
      restoreStockSync(orderId);
      voided = voidCommissionSync(orderId);
    }
    sqlite
      .prepare("INSERT INTO order_events (orderId, fromStatus, toStatus, note, adminId, createdAt) VALUES (?, ?, ?, ?, ?, ?)")
      .run(orderId, row.status, to, [note, proof ? "Payment proof attached" : ""].filter(Boolean).join(" · "), admin.id, now);
    sqlite.exec("COMMIT");
  } catch (err) {
    sqlite.exec("ROLLBACK");
    return { error: err instanceof Error ? err.message : "Could not update the order." };
  }

  let message = `Order marked ${to.replace("_", " ").toLowerCase()}.`;
  if (commission != null) message += ` Affiliate commission ${(commission / 100).toFixed(2)} USD recorded.`;
  if (voided) message += " Affiliate commission voided.";
  if (to === "CANCELLED" || to === "PAID") updateTag("products"); // counted stock changed
  if (lowStock.length) await lowStockAlert(lowStock);
  const { contact } = settings;
  if (to === "SHIPPED" || to === "PAID") {
    const data = await orderEmailData(orderId);
    const sent = data && (to === "SHIPPED" ? await sendOrderShipped(data, contact.email) : await sendPaymentConfirmed(data, contact.email));
    if (sent) message += to === "SHIPPED" ? " Shipped email sent to the customer." : " Payment confirmation sent to the customer.";
    else {
      recordEmailFailure(orderId, to === "SHIPPED" ? "shipped notification" : "payment confirmation");
      message += " The email failed: use Resend below.";
    }
  }
  revalidatePath(`/admin/orders/${orderId}/`);
  return { ok: message };
}

const noteSchema = z.object({ orderId: z.coerce.number().int().positive(), adminNote: z.string().max(5000) });

export async function saveAdminNote(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = noteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Note is too long (5000 characters max)." };
  sqlite
    .prepare("UPDATE orders SET adminNote = ?, updatedAt = ? WHERE id = ?")
    .run(parsed.data.adminNote.trim(), Date.now(), parsed.data.orderId);
  revalidatePath(`/admin/orders/${parsed.data.orderId}/`);
  return { ok: "Note saved." };
}

const resendSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  kind: z.enum(["confirmation", "store", "shipped", "paid"]),
});

/** Resends an order email (e.g. after an "Email failed" event, or when the customer lost it). */
export async function resendOrderEmail(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = resendSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Unknown email." };
  const { orderId, kind } = parsed.data;
  const data = await orderEmailData(orderId);
  if (!data) return { error: "Order not found." };
  if (kind === "shipped" && !data.trackingNumber) return { error: "This order has no tracking number yet." };
  const settings = await getSettings();
  const site = process.env.SITE_URL ?? "https://lppeptide.co";
  const instructions = paymentInstructionsOf(orderId, data.paymentMethod ?? "", settings);
  const ok =
    kind === "confirmation"
      ? await sendOrderConfirmation(data, instructions, settings.contact.email)
      : kind === "store"
        ? await sendNewOrderToStore(data, settings.storeInbox || settings.contact.email, `${site}/admin/orders/${orderId}/`)
        : kind === "paid"
          ? await sendPaymentConfirmed(data, settings.contact.email)
          : await sendOrderShipped(data, settings.contact.email);
  if (!ok) {
    recordEmailFailure(orderId, `${kind} (resend)`);
    revalidatePath(`/admin/orders/${orderId}/`);
    return { error: "Sending failed again. Check the SMTP settings on the server." };
  }
  return { ok: "Email sent." };
}

/** Payment text for emails: the order's snapshot (v2.1), else the method by label (v2), else the v1 text. */
function paymentInstructionsOf(orderId: number, label: string, settings: Settings): string {
  const row = sqlite.prepare("SELECT paymentDetails FROM orders WHERE id = ?").get(orderId) as { paymentDetails: string | null } | undefined;
  const snap = parseSnapshot(row?.paymentDetails);
  if (snap) return paymentText(snap, "");
  return settings.paymentMethods.find((m) => m.label === label)?.instructions ?? settings.paymentInstructions;
}

async function lowStockAlert(items: LowStock[]) {
  const { storeInbox, contact } = await getSettings();
  const site = process.env.SITE_URL ?? "https://lppeptide.co";
  await sendLowStockAlert(storeInbox || contact.email, items, `${site}/admin/products/`);
}

// ---------- v2.1: verify a customer's proof of payment (docs/10 P1, P5, P6, P11) ----------

const decisionSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  submissionId: z.coerce.number().int().positive(),
  note: z.string().trim().max(500).default(""),
});

/** Throws unless the order is PAYMENT_SUBMITTED and the submission is its pending one (sync, inside the transaction). */
function assertPendingSubmission(orderId: number, submissionId: number) {
  const o = sqlite.prepare("SELECT status FROM orders WHERE id = ?").get(orderId) as { status: OrderStatus } | undefined;
  if (!o) throw new Error("Order not found.");
  if (o.status !== "PAYMENT_SUBMITTED") throw new Error("This order is not waiting for a payment check (it may have been handled already).");
  const sub = sqlite.prepare("SELECT status FROM payment_submissions WHERE id = ? AND orderId = ?").get(submissionId, orderId) as
    | { status: string }
    | undefined;
  if (!sub || sub.status !== "PENDING") throw new Error("This proof has already been handled.");
}

/**
 * Approve: the admin has checked the wallet or bank account. Submission → APPROVED, order → PAID (paidAt), counted stock
 * taken, affiliate commission earned, payment-confirmed email. Short counted stock needs "approve anyway" (back-order).
 */
export async function approvePayment(_prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = decisionSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the fields." };
  const { orderId, submissionId, note } = parsed.data;
  const anyway = form.get("approveAnyway") === "on";
  let commission: number | null = null;
  let lowStock: LowStock[] = [];
  let backOrder = false;

  sqlite.exec("BEGIN IMMEDIATE");
  try {
    assertPendingSubmission(orderId, submissionId);
    const short = stockShortSync(orderId);
    if (short.length && !anyway)
      throw new Error(
        `Not enough counted stock: ${short.map((x) => `${x.sku} needs ${x.need}, ${x.have} left`).join("; ")}. Tick "Approve anyway" to approve it as a back-order, or reject the proof.`,
      );
    backOrder = short.length > 0;
    const now = Date.now();
    sqlite
      .prepare("UPDATE payment_submissions SET status = 'APPROVED', adminNote = ?, adminId = ?, decidedAt = ? WHERE id = ?")
      .run(note, admin.id, now, submissionId);
    sqlite.prepare("UPDATE orders SET status = 'PAID', paidAt = ?, updatedAt = ? WHERE id = ?").run(now, now, orderId);
    lowStock = takeStockSync(orderId);
    commission = earnCommissionSync(orderId);
    const eventNote = ["Payment approved", backOrder ? "back-order (stock short)" : "", note].filter(Boolean).join(" · ");
    sqlite
      .prepare("INSERT INTO order_events (orderId, fromStatus, toStatus, note, adminId, createdAt) VALUES (?, 'PAYMENT_SUBMITTED', 'PAID', ?, ?, ?)")
      .run(orderId, eventNote, admin.id, now);
    sqlite.exec("COMMIT");
  } catch (err) {
    sqlite.exec("ROLLBACK");
    return { error: err instanceof Error ? err.message : "Could not approve the payment." };
  }

  updateTag("products");
  if (lowStock.length) await lowStockAlert(lowStock);
  let message = `Payment approved. Order marked paid${backOrder ? " (back-order)" : ""}.`;
  if (commission != null) message += ` Affiliate commission ${(commission / 100).toFixed(2)} USD recorded.`;
  const data = await orderEmailData(orderId);
  const { contact } = await getSettings();
  if (data && (await sendPaymentConfirmed(data, contact.email))) message += " Payment confirmation sent to the customer.";
  else {
    recordEmailFailure(orderId, "payment confirmation");
    message += " The email failed: use Resend below.";
  }
  revalidatePath(`/admin/orders/${orderId}/`);
  return { ok: message };
}

const rejectSchema = decisionSchema.extend({ reason: z.enum(Object.keys(REJECT_REASONS) as [keyof typeof REJECT_REASONS]) });

/** Reject: submission → REJECTED with a reason, order back to PENDING_PAYMENT (14-day clock unchanged), customer emailed. */
export async function rejectPayment(_prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = rejectSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Choose a reason." };
  const { orderId, submissionId, note, reason } = parsed.data;
  if (reason === "other" && !note) return { error: "Add a note for the customer when the reason is Other." };

  sqlite.exec("BEGIN IMMEDIATE");
  try {
    assertPendingSubmission(orderId, submissionId);
    const now = Date.now();
    sqlite
      .prepare("UPDATE payment_submissions SET status = 'REJECTED', reason = ?, adminNote = ?, adminId = ?, decidedAt = ? WHERE id = ?")
      .run(reason, note, admin.id, now, submissionId);
    sqlite.prepare("UPDATE orders SET status = 'PENDING_PAYMENT', updatedAt = ? WHERE id = ?").run(now, orderId);
    sqlite
      .prepare("INSERT INTO order_events (orderId, fromStatus, toStatus, note, adminId, createdAt) VALUES (?, 'PAYMENT_SUBMITTED', 'PENDING_PAYMENT', ?, ?, ?)")
      .run(orderId, `Proof rejected: ${REJECT_REASONS[reason]}${note ? ` · ${note}` : ""}`, admin.id, now);
    sqlite.exec("COMMIT");
  } catch (err) {
    sqlite.exec("ROLLBACK");
    return { error: err instanceof Error ? err.message : "Could not reject the proof." };
  }

  let message = "Proof rejected. The order is waiting for payment again.";
  const data = await orderEmailData(orderId);
  const { contact } = await getSettings();
  if (data && (await sendProofRejected(data, REJECT_REASONS[reason], note, contact.email))) message += " The customer was emailed.";
  else {
    recordEmailFailure(orderId, "proof rejected");
    message += " The email to the customer failed.";
  }
  revalidatePath(`/admin/orders/${orderId}/`);
  return { ok: message };
}
