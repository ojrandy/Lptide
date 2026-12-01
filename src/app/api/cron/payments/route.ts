import { revalidatePath } from "next/cache";
import { cronAuthorized, runPaymentSweep } from "@/lib/payment-sweep";

// POST /api/cron/payments/ with header `x-cron-secret: $CRON_SECRET` — payment reminders and auto-cancel (docs/10 P9).
// Called daily by cPanel cron (docs/08). Idempotent: safe to call more often.

export async function POST(req: Request) {
  if (!cronAuthorized(req.headers.get("x-cron-secret"))) return new Response("Not found", { status: 404 });
  const result = await runPaymentSweep();
  if (result.cancelled) revalidatePath("/admin/orders/");
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
