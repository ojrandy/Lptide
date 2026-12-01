import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { LocaleLink as Link } from "@/i18n/client";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import { Suspense } from "react";
import { ClearCartAfterOrder } from "@/components/store/cart/ClearCartAfterOrder";
import { CopyValue, ProofForm } from "@/components/store/order/PaymentProof";
import { countryName } from "@/content/countries";
import { db, sqlite } from "@/db";
import { NUMBER_LOCALE } from "@/i18n/config";
import { orderItems, orders, warehouses } from "@/db/schema";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/translate";
import { formatCents } from "@/lib/money";
import { verifyOrderToken } from "@/lib/order-token";
import { detailRows, parseSnapshot, snapshotOf, type PaymentSnapshot } from "@/lib/payments";
import { qrSvg } from "@/lib/qr";
import { getSettings } from "@/lib/queries/settings";
import { paymentFieldsSchema, trackingUrl } from "@/lib/settings-schema";
import "@/styles/live/cart.css";

// /order/{number}/?t={token} — confirmation, payment details and the proof-of-payment upload (docs/10 v2.1).
// Private: the token is an HMAC of the order number (doc 02), the page is never cached or indexed.

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

export default async function OrderPage(props: PageProps<"/[lang]/order/[number]">) {
  const { t } = await getI18n();
  return (
    <div className="site-shell">
      <main className="cart-page">
        <Suspense
          fallback={
            <header className="cart-heading">
              <h1>{t("order.loading")}</h1>
            </header>
          }
        >
          <OrderDetails {...props} />
        </Suspense>
      </main>
    </div>
  );
}

async function OrderDetails({ params, searchParams }: PageProps<"/[lang]/order/[number]">) {
  const [{ number }, sp, { t, href, locale }] = await Promise.all([params, searchParams, getI18n()]);
  const token = typeof sp.t === "string" ? sp.t : null;
  const upper = number.toUpperCase();
  if (!/^LP-\d{4}-[A-Z0-9]{4,8}$/.test(upper) || !verifyOrderToken(upper, token)) notFound();

  const [order] = await db
    .select({ order: orders, warehouseName: warehouses.name })
    .from(orders)
    .innerJoin(warehouses, eq(warehouses.code, orders.warehouseCode))
    .where(eq(orders.number, upper))
    .limit(1);
  if (!order) notFound();
  const o = order.order;
  const [items, settings] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, o.id)).orderBy(asc(orderItems.id)),
    getSettings(),
  ]);
  const { contact } = settings;
  const status = t(`order.s.${o.status}` as MessageKey);
  // What the customer was told to pay with: the snapshot taken at checkout (v2.1); older orders look the method up by
  // label (v2) or show the general v1 text.
  const legacy = settings.paymentMethods.find((m) => m.label === o.paymentMethod);
  const pay: PaymentSnapshot | null =
    parseSnapshot(o.paymentDetails) ??
    (legacy
      ? snapshotOf(legacy)
      : o.paymentMethod
        ? null
        : { type: "other", label: "", fields: paymentFieldsSchema.parse({}), instructions: settings.paymentInstructions, adjustPercent: 0 });
  const reference = o.paymentRef ?? o.number;
  const awaiting = o.status === "PENDING_PAYMENT" || o.status === "PAYMENT_SUBMITTED";
  const crypto = pay?.type === "crypto";
  const last = awaiting
    ? (sqlite.prepare("SELECT status, reason, adminNote FROM payment_submissions WHERE orderId = ? ORDER BY id DESC LIMIT 1").get(o.id) as
        | { status: string; reason: string | null; adminNote: string }
        | undefined)
    : undefined;
  const rejected = o.status === "PENDING_PAYMENT" && last?.status === "REJECTED" ? last : undefined;

  return (
    <>
      <ClearCartAfterOrder />
      <nav className="cart-breadcrumb" aria-label={t("checkout.breadcrumb")}>
        <Link href={href("/catalog/")}>{t("common.home")}</Link>
        <span>{t("order.title", { number: o.number })}</span>
      </nav>
      <header className="cart-heading">
        <h1>{t("order.title", { number: o.number })}</h1>
        <p>
          {o.status === "PENDING_PAYMENT" ? t("order.thanksPay") : t("order.status", { status })}{" "}
          {t("order.confirmationSent", { email: o.email })}
        </p>
      </header>
      {awaiting && (
        <section className="lp-pay" aria-label={t("order.howToPay")}>
          {o.status === "PAYMENT_SUBMITTED" ? (
            <article className="summary-card lp-pay-done" role="status">
              <h2>{t("order.submittedTitle")}</h2>
              <p>{t("order.submittedText")}</p>
            </article>
          ) : (
            <>
              <article className="summary-card lp-pay-card">
                <h2>{t("order.payTitle")}</h2>
                <p className="lp-pay-amount">
                  <span>{t("order.amount")}</span>
                  <strong>{formatCents(o.totalCents)}</strong>
                </p>
                <p className="lp-muted">{t("order.amountNote")}</p>
                {pay?.label && <p>{t("order.payWith", { method: pay.label })}</p>}
                {pay && detailRows(pay).length > 0 && (
                  <dl className="lp-pay-details">
                    {detailRows(pay).map((r) => (
                      <div key={r.key}>
                        <dt>{t(`order.f.${r.key}` as MessageKey)}</dt>
                        <dd>{r.copy ? <CopyValue value={r.value} /> : r.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {crypto && pay.fields.network && <p className="lp-pay-warn">{t("order.networkWarning", { network: pay.fields.network })}</p>}
                {crypto && pay.fields.address && (
                  <>
                    <div className="lp-pay-qr" role="img" aria-label={t("order.qr")} dangerouslySetInnerHTML={{ __html: qrSvg(pay.fields.address) }} />
                    <p className="lp-pay-warn">{t("order.addressWarning")}</p>
                  </>
                )}
                <p className="lp-payment-ref">
                  <span>{t("order.paymentRef")}</span>
                  <strong>{reference}</strong>
                </p>
                <p>{t("order.includeRef")}</p>
                {pay?.instructions && <Markdown>{pay.instructions}</Markdown>}
                {o.autoCancelAt && (
                  <p className="lp-muted">
                    {t("order.autoCancel", {
                      date: o.autoCancelAt.toLocaleDateString(NUMBER_LOCALE[locale], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
                    })}
                  </p>
                )}
              </article>
              <article className="summary-card lp-pay-card">
                <h2>{t("order.proofTitle")}</h2>
                {rejected && (
                  <div className="cart-unavailable-summary" role="alert">
                    <strong>{t("order.rejectedTitle")}</strong>
                    <p>
                      {t("order.rejectedText", { reason: t(`order.reason.${rejected.reason ?? "other"}` as MessageKey) })}{" "}
                      {rejected.adminNote} {t("order.rejectedAgain")}
                    </p>
                  </div>
                )}
                <ProofForm number={o.number} token={token ?? ""} crypto={crypto} />
              </article>
            </>
          )}
        </section>
      )}
      <section className="cart-layout" aria-label={t("order.title", { number: o.number })}>
        <div className="cart-items">
          <p className="cart-warehouse-notice">
            <strong>{t("order.statusLabel", { status })}</strong>
            <span>{t("order.shipsFrom", { warehouse: order.warehouseName })}</span>
            {o.trackingNumber && (
              <span>
                {t("order.tracking", { tracking: `${o.carrier ? `${o.carrier} ` : ""}${o.trackingNumber}` })} ·{" "}
                <a href={trackingUrl(settings.carriers, o.carrier, o.trackingNumber)} target="_blank" rel="noopener noreferrer">
                  {t("order.trackPackage")}
                </a>
              </span>
            )}
          </p>
          {items.map((i) => (
            <article key={i.id} className="cart-item">
              <span aria-hidden="true" />
              <div className="cart-item-main">
                <div className="cart-item-title-row">
                  <h2>{i.name}</h2>
                </div>
                <p>
                  <strong>{i.sku}</strong> {i.specification}
                </p>
                <small>{t("order.quantity", { qty: i.qty })}</small>
              </div>
              <div className="cart-item-price">
                <strong>{formatCents(i.lineCents)}</strong>
                <small>{t("cart.each", { price: formatCents(i.unitCents) })}</small>
              </div>
            </article>
          ))}
          <article className="summary-card lp-order-address">
            <h2>{t("order.shipTo")}</h2>
            <p>
              {[o.name, o.addressLine1, o.addressLine2, [o.postalCode, o.city, o.region].filter(Boolean).join(" "), countryName(o.country), o.phone]
                .filter(Boolean)
                .map((line, n) => (
                  <span key={n}>
                    {line}
                    <br />
                  </span>
                ))}
            </p>
            {o.customerNote && (
              <p>
                <strong>{t("order.yourNote")}</strong> {o.customerNote}
              </p>
            )}
          </article>
        </div>
        <aside className="cart-sidebar" aria-label={t("cart.summary")}>
          <section className="summary-card">
            <h2>{t("cart.summary")}</h2>
            <dl>
              <div>
                <dt>{t("cart.subtotal")}</dt>
                <dd>{formatCents(o.subtotalCents)}</dd>
              </div>
              <div>
                <dt>{t("cart.shipping")}</dt>
                <dd>{formatCents(o.shippingCents)}</dd>
              </div>
              <div>
                <dt>{t("cart.handlingShort")}</dt>
                <dd>{formatCents(o.handlingCents)}</dd>
              </div>
              {o.paymentAdjustCents !== 0 && (
                <div>
                  <dt>{t(o.paymentAdjustCents < 0 ? "order.adjustDiscount" : "order.adjustFee")}</dt>
                  <dd>{formatCents(o.paymentAdjustCents)}</dd>
                </div>
              )}
            </dl>
            <div className="summary-total">
              <strong>{t("cart.total")}</strong>
              <span>{formatCents(o.totalCents)}</span>
            </div>
          </section>
          <section className="summary-card lp-payment">
            <h2>{t("order.questions")}</h2>
            <p>{t("order.includeNumber")}</p>
            <p>
              {contact.email && (
                <>
                  <a href={`mailto:${contact.email}?subject=${encodeURIComponent(`Order ${o.number}`)}`}>{contact.email}</a>
                  <br />
                </>
              )}
              {contact.telegram && (
                <a href={contact.telegram} target="_blank" rel="noopener noreferrer">
                  Telegram {contact.telegramAdmins.join(" ")}
                </a>
              )}
              {contact.telegram && contact.whatsapp && <br />}
              {contact.whatsapp && (
                <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
              )}
            </p>
          </section>
        </aside>
      </section>
    </>
  );
}
