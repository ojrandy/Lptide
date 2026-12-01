import { randomInt } from "node:crypto";
import { sqlite } from "@/db";
import { getSettings } from "@/lib/queries/settings";
import { adjustCents, DAY_MS, PAYMENT_TIMING, type PaymentSnapshot } from "./payments";
import { orderTotals, type Rule, type Totals } from "./pricing";
import type { CartInput, CheckoutFields } from "./validation";

// Cart pricing and order creation. Synchronous on the raw node:sqlite handle (doc 03): a synchronous
// BEGIN … COMMIT cannot interleave with other requests, so stock/price checks and inserts are atomic.
// Client prices are never read: every amount comes from product_prices for the cart's warehouse (doc 04).

export type QuoteLine = {
  productId: number;
  slug: string;
  name: string;
  sku: string;
  specification: string;
  image: string | null;
  qty: number;
  unitCents: number;
  listCents: number;
  lineCents: number;
  /** null when the line can be ordered. */
  problem: null | "unavailable" | "out_of_stock" | "not_enough_stock";
  /** Counted stock left at this warehouse (null = not counted). */
  stockQty: number | null;
};

export type Quote = {
  warehouse: { code: string; name: string; countries: string[] } | null;
  country: string | null;
  countryOk: boolean;
  lines: QuoteLine[];
  totals: Totals;
  minimumOrderCents: number;
  /** True when every line is orderable, the country is served, a shipping rule matches and the minimum is met. */
  canOrder: boolean;
};

type CheckoutRules = { handlingPercent: number; minimumOrderCents: number };

const warehouseStmt = () => sqlite.prepare("SELECT code, name, countries, active FROM warehouses WHERE code = ?");

type RuleRow = Omit<Rule, "countries" | "active"> & { countries: string; active: number };

/** Shipping rules of a warehouse (sync, safe inside a transaction). */
export function loadRulesSync(warehouseCode: string): Rule[] {
  return (sqlite.prepare("SELECT * FROM shipping_rules WHERE warehouseCode = ?").all(warehouseCode) as unknown as RuleRow[]).map((r) => ({
    id: r.id,
    name: r.name,
    countries: JSON.parse(r.countries) as string[],
    minGrams: r.minGrams,
    maxGrams: r.maxGrams,
    minItems: r.minItems,
    maxItems: r.maxItems,
    mode: r.mode,
    firstCents: r.firstCents,
    additionalCents: r.additionalCents,
    stepGrams: r.stepGrams,
    freeOverCents: r.freeOverCents,
    sort: r.sort,
    active: !!r.active,
  }));
}
const linesStmt = (n: number) =>
  sqlite.prepare(
    `SELECT p.id, p.slug, p.name, p.sku, p.specification, p.images, p.weightKg, p.enabled,
            pp.priceCents, pp.listCents, pp.inStock, pp.stockQty
       FROM products p
       LEFT JOIN product_prices pp ON pp.productId = p.id AND pp.warehouseCode = ?
      WHERE p.id IN (${Array(n).fill("?").join(",")})`,
  );

type Row = {
  id: number;
  slug: string;
  name: string;
  sku: string;
  specification: string;
  images: string;
  weightKg: number | null;
  enabled: number;
  priceCents: number | null;
  listCents: number | null;
  inStock: number | null;
  stockQty: number | null;
};

/** Prices a cart from the database. Sync: safe to call inside a transaction. */
export function priceCartSync(input: CartInput, rules: CheckoutRules): Quote {
  const wh = warehouseStmt().get(input.warehouseCode) as
    | { code: string; name: string; countries: string; active: number }
    | undefined;
  const warehouse = wh && wh.active ? { code: wh.code, name: wh.name, countries: JSON.parse(wh.countries) as string[] } : null;
  const shipRules = warehouse ? loadRulesSync(warehouse.code) : [];

  // Merge duplicate product lines.
  const qty = new Map<number, number>();
  for (const l of input.lines) qty.set(l.productId, Math.min(99, (qty.get(l.productId) ?? 0) + l.qty));
  const ids = [...qty.keys()];
  const rows = new Map(
    (linesStmt(ids.length).all(input.warehouseCode, ...ids) as Row[]).map((r) => [r.id, r]),
  );

  const lines: QuoteLine[] = [];
  const weights: { unitCents: number; qty: number; weightKg: number | null }[] = [];
  for (const id of ids) {
    const r = rows.get(id);
    if (!r) continue; // deleted product: silently dropped
    const q = qty.get(id)!;
    const problem: QuoteLine["problem"] =
      !warehouse || !r.enabled || r.priceCents == null
        ? "unavailable"
        : !r.inStock || r.stockQty === 0
          ? "out_of_stock"
          : r.stockQty != null && r.stockQty < q
            ? "not_enough_stock"
            : null;
    const unitCents = r.priceCents ?? 0;
    lines.push({
      productId: r.id,
      slug: r.slug,
      name: r.name,
      sku: r.sku,
      specification: r.specification,
      image: (JSON.parse(r.images) as string[])[0] ?? null,
      qty: q,
      unitCents,
      listCents: r.listCents ?? unitCents,
      lineCents: unitCents * q,
      problem,
      stockQty: r.stockQty,
    });
    if (!problem) weights.push({ unitCents, qty: q, weightKg: r.weightKg });
  }

  const countryOk = !!warehouse && !!input.country && warehouse.countries.includes(input.country);
  const totals = orderTotals(weights, {
    rules: shipRules,
    country: countryOk ? input.country : null,
    handlingPercent: rules.handlingPercent,
    minimumOrderCents: rules.minimumOrderCents,
  });
  const canOrder =
    lines.length > 0 && lines.every((l) => !l.problem) && countryOk && !totals.noShippingRule && totals.shortCents === 0;
  return { warehouse, country: input.country, countryOk, lines, totals, minimumOrderCents: rules.minimumOrderCents, canOrder };
}

export async function priceCart(input: CartInput): Promise<Quote> {
  const { checkout } = await getSettings();
  return priceCartSync(input, checkout);
}

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0/O, 1/I/L

/** LP-YYMM-XXXXXX: human-friendly, non-sequential (doc 04). */
export function newOrderNumber(now = new Date()): string {
  const yymm = `${String(now.getUTCFullYear()).slice(2)}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  let suffix = "";
  for (let i = 0; i < 6; i++) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `LP-${yymm}-${suffix}`;
}

/** Payment reference customers put on a transfer: LP + 8 characters, unique per order (docs/10 V5). */
export function newPaymentRef(): string {
  let s = "LP";
  for (let i = 0; i < 8; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

export type LowStock = { sku: string; name: string; warehouseCode: string; stockQty: number; threshold: number };
export type CreatedOrder = { id: number; number: string; paymentRef: string; quote: Quote; adjustCents: number; totalCents: number };

/** Order context beyond the form (v2): who placed it, how they pay, who referred them. */
export type OrderContext = {
  customerId: number | null;
  /** Referral code from the lp_ref cookie; ignored unless the affiliate is approved and is not the buyer. */
  referralCode: string | null;
  paymentMethod: string;
  /** v2.1: the chosen method as shown to the customer (null when no method is configured). */
  payment?: PaymentSnapshot | null;
  locale: string;
};

/**
 * Re-prices the cart and writes order + item snapshots + first event in one synchronous transaction.
 * Throws OrderError when the cart can no longer be ordered as shown.
 */
export function createOrderSync(
  cart: CartInput,
  fields: CheckoutFields,
  ip: string,
  rules: CheckoutRules,
  ctx: OrderContext = { customerId: null, referralCode: null, paymentMethod: "", locale: "en" },
): CreatedOrder {
  sqlite.exec("BEGIN IMMEDIATE");
  try {
    const quote = priceCartSync({ ...cart, country: fields.country }, rules);
    if (!quote.warehouse) throw new OrderError("This warehouse is not accepting orders. Please choose another one.");
    if (!quote.countryOk) throw new OrderError(`${quote.warehouse.name} does not ship to the selected country.`);
    if (quote.lines.length === 0 || quote.lines.some((l) => l.problem))
      throw new OrderError("Some products are no longer available from this warehouse. Please review your cart.");
    if (quote.totals.noShippingRule)
      throw new OrderError("We have no shipping option for this cart and destination. Please contact support.");
    if (quote.totals.shortCents > 0) throw new OrderError("The order is below the minimum order value.");

    // Self-referral (same email or same account) earns nothing.
    const affiliate = ctx.referralCode
      ? (sqlite
          .prepare(
            `SELECT a.id FROM affiliates a JOIN customers c ON c.id = a.customerId
              WHERE a.code = ? COLLATE NOCASE AND a.status = 'APPROVED' AND c.email <> ? AND c.id IS NOT ?`,
          )
          .get(ctx.referralCode, fields.email, ctx.customerId) as { id: number } | undefined)
      : undefined;

    const now = Date.now();
    const insertOrder = sqlite.prepare(
      `INSERT INTO orders (number, status, warehouseCode, email, name, phone, country, addressLine1, addressLine2, city,
         region, postalCode, customerNote, subtotalCents, shippingCents, handlingCents, totalCents, ip, createdAt, updatedAt,
         customerId, paymentMethod, paymentRef, affiliateId, locale, paymentAdjustCents, paymentDetails, autoCancelAt)
       VALUES (?, 'PENDING_PAYMENT', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    // Method discount or fee on the product subtotal (docs/10 P10), priced here like everything else.
    const adjust = ctx.payment ? adjustCents(quote.totals.subtotalCents, ctx.payment.adjustPercent) : 0;
    const totalCents = quote.totals.totalCents + adjust;
    let number = "";
    let paymentRef = "";
    let orderId = 0;
    for (let attempt = 0; attempt < 5 && !orderId; attempt++) {
      number = newOrderNumber();
      paymentRef = newPaymentRef();
      try {
        const res = insertOrder.run(
          number,
          quote.warehouse.code,
          fields.email,
          fields.name,
          fields.phone,
          fields.country,
          fields.addressLine1,
          fields.addressLine2,
          fields.city,
          fields.region,
          fields.postalCode,
          fields.customerNote,
          quote.totals.subtotalCents,
          quote.totals.shippingCents,
          quote.totals.handlingCents,
          totalCents,
          ip,
          now,
          now,
          ctx.customerId,
          ctx.paymentMethod,
          paymentRef,
          affiliate?.id ?? null,
          ctx.locale,
          adjust,
          ctx.payment ? JSON.stringify(ctx.payment) : null,
          now + PAYMENT_TIMING.cancelDays * DAY_MS,
        );
        orderId = Number(res.lastInsertRowid);
      } catch (err) {
        if (!String(err).includes("UNIQUE")) throw err; // order number or payment ref collision: try another
      }
    }
    if (!orderId) throw new Error("Could not allocate an order number");

    const insertItem = sqlite.prepare(
      `INSERT INTO order_items (orderId, productId, sku, name, specification, unitCents, listCents, qty, lineCents)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const l of quote.lines)
      insertItem.run(orderId, l.productId, l.sku, l.name, l.specification, l.unitCents, l.listCents, l.qty, l.lineCents);

    // Counted stock is not reserved here: it is taken when the payment is approved (docs/10 P5).
    sqlite
      .prepare("INSERT INTO order_events (orderId, fromStatus, toStatus, note, createdAt) VALUES (?, NULL, 'PENDING_PAYMENT', ?, ?)")
      .run(orderId, `Order placed by customer${ctx.paymentMethod ? ` (pays by ${ctx.paymentMethod})` : ""}`, now);

    sqlite.exec("COMMIT");
    return { id: orderId, number, paymentRef, quote, adjustCents: adjust, totalCents };
  } catch (err) {
    sqlite.exec("ROLLBACK");
    throw err;
  }
}

/** A problem the customer can fix (message is safe to show). */
export class OrderError extends Error {}

/** Notes a failed email on the order timeline ("Email failed: …") so an admin sees it and can resend. */
export function recordEmailFailure(orderId: number, what: string) {
  const row = sqlite.prepare("SELECT status FROM orders WHERE id = ?").get(orderId) as { status: string } | undefined;
  if (!row) return;
  sqlite
    .prepare("INSERT INTO order_events (orderId, fromStatus, toStatus, note, createdAt) VALUES (?, ?, ?, ?, ?)")
    .run(orderId, row.status, row.status, `Email failed: ${what}`, Date.now());
}

/** A counted line that has less stock than the order needs (shown to the admin before approving). */
export type StockShort = { sku: string; name: string; need: number; have: number };

/** Counted lines of an order that the warehouse cannot cover right now (sync). */
export function stockShortSync(orderId: number): StockShort[] {
  return sqlite
    .prepare(
      `SELECT oi.sku, oi.name, sum(oi.qty) need, pp.stockQty have
         FROM order_items oi JOIN orders o ON o.id = oi.orderId
         JOIN product_prices pp ON pp.productId = oi.productId AND pp.warehouseCode = o.warehouseCode
        WHERE oi.orderId = ? AND pp.stockQty IS NOT NULL
        GROUP BY oi.productId HAVING pp.stockQty < sum(oi.qty)`,
    )
    .all(orderId) as StockShort[];
}

/**
 * Takes counted stock for a paid order (docs/10 V7 + P5): decrement (never below 0), mark out of stock at 0,
 * report a crossing of the low-stock threshold. Idempotent through `orders.stockTaken`. Sync: call inside a transaction.
 */
export function takeStockSync(orderId: number): LowStock[] {
  const o = sqlite.prepare("SELECT warehouseCode, stockTaken FROM orders WHERE id = ?").get(orderId) as
    | { warehouseCode: string; stockTaken: number }
    | undefined;
  if (!o || o.stockTaken) return [];
  const threshold = (sqlite.prepare("SELECT lowStockThreshold t FROM warehouses WHERE code = ?").get(o.warehouseCode) as { t: number }).t;
  const lines = sqlite
    .prepare(
      `SELECT oi.productId, oi.sku, oi.name, sum(oi.qty) qty, pp.stockQty
         FROM order_items oi JOIN product_prices pp ON pp.productId = oi.productId AND pp.warehouseCode = ?
        WHERE oi.orderId = ? AND pp.stockQty IS NOT NULL GROUP BY oi.productId`,
    )
    .all(o.warehouseCode, orderId) as { productId: number; sku: string; name: string; qty: number; stockQty: number }[];
  const take = sqlite.prepare(
    `UPDATE product_prices SET stockQty = max(stockQty - ?, 0), inStock = CASE WHEN stockQty - ? <= 0 THEN 0 ELSE inStock END
      WHERE productId = ? AND warehouseCode = ?`,
  );
  const lowStock: LowStock[] = [];
  for (const l of lines) {
    take.run(l.qty, l.qty, l.productId, o.warehouseCode);
    const left = Math.max(l.stockQty - l.qty, 0);
    if (left <= threshold && l.stockQty > threshold)
      lowStock.push({ sku: l.sku, name: l.name, warehouseCode: o.warehouseCode, stockQty: left, threshold });
  }
  sqlite.prepare("UPDATE orders SET stockTaken = 1 WHERE id = ?").run(orderId);
  return lowStock;
}

/** Puts counted stock back when an order is cancelled, if it was taken (sync: call inside the caller's transaction). */
export function restoreStockSync(orderId: number) {
  const o = sqlite.prepare("SELECT warehouseCode, stockTaken FROM orders WHERE id = ?").get(orderId) as
    | { warehouseCode: string; stockTaken: number }
    | undefined;
  if (!o || !o.stockTaken) return;
  const items = sqlite.prepare("SELECT productId, qty FROM order_items WHERE orderId = ?").all(orderId) as { productId: number; qty: number }[];
  const put = sqlite.prepare(
    "UPDATE product_prices SET stockQty = stockQty + ?, inStock = 1 WHERE productId = ? AND warehouseCode = ? AND stockQty IS NOT NULL",
  );
  for (const i of items) put.run(i.qty, i.productId, o.warehouseCode);
  sqlite.prepare("UPDATE orders SET stockTaken = 0 WHERE id = ?").run(orderId);
}
