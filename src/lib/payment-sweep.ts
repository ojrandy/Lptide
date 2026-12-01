import { timingSafeEqual } from "node:crypto";
import { sqlite } from "@/db";
import { voidCommissionSync } from "@/lib/affiliate";
import { orderEmailData } from "@/lib/admin/orders";
import { sendOrderAutoCancelled, sendPaymentReminder } from "@/lib/email";
import { recordEmailFailure, restoreStockSync } from "@/lib/orders";
import { DAY_MS, parseSnapshot, PAYMENT_TIMING, paymentText } from "@/lib/payments";
import { getSettings } from "@/lib/queries/settings";

// Payment reminders and auto-cancel (docs/10 P9). Run daily by cPanel cron through /api/cron/payments/, and at most
// hourly when an admin opens the overview (fallback). Only PENDING_PAYMENT orders with an autoCancelAt are touched:
// PAYMENT_SUBMITTED always waits for the admin, and orders from before v2.1 have no autoCancelAt.

export type SweepResult = { reminded: number; cancelled: number };

let lastRun = 0;

/** The overview fallback: runs the sweep when the last one is more than an hour old (per server process). */
export async function sweepIfDue(): Promise<void> {
  if (Date.now() - lastRun < 60 * 60_000) return;
  await runPaymentSweep();
}

export async function runPaymentSweep(now = Date.now()): Promise<SweepResult> {
  lastRun = now;
  const due = sqlite
    .prepare(
      `SELECT id, createdAt, autoCancelAt, remindersSent, paymentDetails FROM orders
        WHERE status = 'PENDING_PAYMENT' AND autoCancelAt IS NOT NULL`,
    )
    .all() as { id: number; createdAt: number; autoCancelAt: number; remindersSent: number; paymentDetails: string | null }[];
  if (due.length === 0) return { reminded: 0, cancelled: 0 };
  const settings = await getSettings();
  const contact = settings.contact.email;
  let reminded = 0;
  let cancelled = 0;

  for (const o of due) {
    if (now >= o.autoCancelAt) {
      // Re-checked inside the transaction: the customer may have uploaded a proof since the SELECT.
      let done = false;
      sqlite.exec("BEGIN IMMEDIATE");
      try {
        const r = sqlite.prepare("UPDATE orders SET status = 'CANCELLED', updatedAt = ? WHERE id = ? AND status = 'PENDING_PAYMENT'").run(now, o.id);
        if (r.changes) {
          restoreStockSync(o.id); // no-op unless stock was taken
          voidCommissionSync(o.id);
          sqlite
            .prepare("INSERT INTO order_events (orderId, fromStatus, toStatus, note, createdAt) VALUES (?, 'PENDING_PAYMENT', 'CANCELLED', ?, ?)")
            .run(o.id, `Cancelled automatically: no confirmed payment within ${PAYMENT_TIMING.cancelDays} days`, now);
          done = true;
        }
        sqlite.exec("COMMIT");
      } catch (err) {
        sqlite.exec("ROLLBACK");
        console.error("[payments] auto-cancel failed", o.id, err);
        continue;
      }
      if (!done) continue;
      cancelled++;
      const data = await orderEmailData(o.id);
      if (!data || !(await sendOrderAutoCancelled(data, PAYMENT_TIMING.cancelDays, contact))) recordEmailFailure(o.id, "auto-cancel notice");
      continue;
    }

    // Reminders: the latest one due (a missed cron run sends one email, not two).
    const age = now - o.createdAt;
    const step = PAYMENT_TIMING.reminderDays.filter((d) => age >= d * DAY_MS).length;
    if (step <= o.remindersSent) continue;
    sqlite.prepare("UPDATE orders SET remindersSent = ? WHERE id = ? AND status = 'PENDING_PAYMENT'").run(step, o.id);
    const data = await orderEmailData(o.id);
    const payment = paymentText(parseSnapshot(o.paymentDetails), settings.paymentInstructions);
    if (data && (await sendPaymentReminder(data, payment, new Date(o.autoCancelAt), contact))) reminded++;
    else recordEmailFailure(o.id, "payment reminder");
  }
  if (cancelled) console.info(`[payments] auto-cancelled ${cancelled} unpaid order(s)`);
  return { reminded, cancelled };
}

/** Checks the cron secret header against CRON_SECRET (unset = the route is off). */
export function cronAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || !header) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(header);
  return a.length === b.length && timingSafeEqual(a, b);
}
