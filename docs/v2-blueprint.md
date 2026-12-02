# v2 Blueprint — reusable e-commerce model (from the LPPEPTIDE build)

The approved v2 + v2.1 of the LPPEPTIDE store, written so it can be copied to another project as is.
Sources: docs/02, 03, 04, 08, 09, 10. Items marked *(project-specific)* are the values to replace.

---

## 1. Product scope

A self-hosted store with these parts. Each is a module and can be dropped.

| Module | What the customer gets | What the admin gets |
|---|---|---|
| **Catalog** | Categories, product pages, search, per-warehouse prices (sale + struck list price), stock badges | Product edit, prices / stock per warehouse, visibility toggle, image upload |
| **Cart + checkout** | One warehouse per cart, delivery country, server quote, guest checkout, saved addresses | Checkout rules (handling %, minimum order) |
| **Accounts** | Email + password (verification, reset), optional Google sign-in, order history, addresses, cart synced across devices | Customers list |
| **Shipping rules engine** | Fee shown at checkout; no matching rule = clear "cannot ship" message | Rules CRUD per warehouse + "preview a cart" tester |
| **Payments (manual, v2.1)** | Picks a method, sees the details (Copy buttons, crypto QR), uploads proof | Typed methods on/off, verification queue, approve / reject with reason |
| **Fulfilment** | Order page with status, carrier tracking link, public tracking panel | Status transitions, carrier list with URL templates, shipped email |
| **Stock** | Out-of-stock blocking | Optional counted stock, low-stock email + list |
| **Affiliates** | Apply, referral link `?ref=CODE`, dashboard (clicks, orders, commission, payouts) | Approve / reject / suspend, commission %, payout log |
| **Reviews + Q&A** | Verified-buyer reviews, public questions | Moderation queue (approve, reject, answer, delete) |
| **i18n** | `/es`, `/pt` (any locales) for every page; UI strings translated; optional per-product translations | Per-product translations |
| **Support** | First-party widget (Telegram / WhatsApp / email / tracking / FAQ) | Contact links in Settings |
| **Admin dashboard** | — | KPIs vs previous period, revenue bars, status mix, top products, "to do" list, sidebar counters |

Out of scope (backlog): payment provider integration, carrier APIs, machine translation of product content, commission as store credit, multi-instance DB.

---

## 2. Architecture

One Next.js app, one SQLite file, one public uploads folder, one private folder. No separate API server.

```
Browser ─HTTPS─► host (cPanel Passenger or VPS + Caddy) ─► Next.js
                   ├─ RSC pages (storefront [lang] + admin)
                   ├─ Server Actions (all mutations)
                   ├─ node:sqlite via Drizzle sqlite-proxy ─► data/app.db
                   ├─ fs ─► UPLOAD_DIR (public /uploads) · PRIVATE_DIR (admin-only files)
                   ├─ Nodemailer ─SMTP─► client's own mailbox (fallback: data/mail/*.eml)
                   └─ /api/cron/* (secret header) ◄─ daily cron
```

### Stack (all pure JS, no native addons, no third-party services)
Next.js 16 App Router · React 19 · TypeScript strict · Tailwind 4 · SQLite (`node:sqlite`) + Drizzle (`sqlite-proxy`) · Zod · Server Actions · jose (JWT) + bcryptjs · Zustand (cart) · Nodemailer · react-markdown · qrcode-generator.
Deliberately not used: Auth.js (beta, no sqlite-proxy adapter), next-intl (native deps), Prisma, Postgres, Stripe/PayPal, shadcn runtime packages (small in-house admin components instead).

### Folder layout
```
src/app/(store)/[lang]/...   storefront (en unprefixed via proxy rewrite)
src/app/(admin)/admin/...    admin, own root layout
src/app/api/cron/...         cron routes
src/lib/actions/*            'use server' mutations
src/lib/queries/*            reads for RSC ('use cache' + cacheTag)
src/lib/pricing.ts           totals + shipping engine (one place)
src/lib/auth.ts              requireAdmin(), requireCustomer(), sessions
src/i18n/                    typed dictionaries per locale
src/db/schema.ts, drizzle/   schema + SQL migrations
src/proxy.ts                 canonical URLs, locale rewrite, admin gate, real 404s, www→apex
```

### Key architecture decisions
| # | Decision | Why |
|---|---|---|
| A1 | SQLite + Drizzle; transactions run synchronously (`BEGIN IMMEDIATE`) on the raw handle | Zero ops; synchronous code cannot interleave, so checkout is atomic |
| A2 | Server Actions for every mutation; no custom POST APIs except cron | Built-in CSRF/origin check |
| A3 | Cache Components: reads use `'use cache'` + `cacheLife` + `cacheTag`; admin saves call `updateTag` | Fast pages, admin edits show on the next request |
| A4 | Migrations run at server start (`instrumentation.ts`) | Shared hosting has no shell |
| A5 | Emails sent with `after()`; failures logged as order events with a Resend button | Email never fails an order |
| A6 | Data dirs outside the app root | Deploys never touch data |

---

## 3. Data model

Conventions: money in **integer cents**; timestamps integer ms; display-only rich content in JSON columns; queried content in tables; legacy IDs kept.

```
categories        id, slug unique, name, description, introMd, sort
warehouses        code PK, name, countries json, active, sort, lowStockThreshold int 5
products          id, slug unique, name, subtitle, description, categoryId, sku, images json,
                  tags json, rating, reviewCount (display values), sections json, enabled, sort
product_prices    productId + warehouseCode (PK), priceCents, listCents, inStock, stockQty null (null = not counted)
product_translations  productId + locale (PK), name, subtitle, description
product_reviews   id, productId, customerId?, orderId?, authorName, rating 1-5, title, content, verified,
                  status PENDING|APPROVED|REJECTED, source import|customer
product_questions id, productId, customerId?, authorName, email, question, answer, status, source

customers         id, email unique lowercase, name, passwordHash?, googleSub?, emailVerifiedAt?, lastLoginAt
customer_addresses id, customerId, label, name, phone, country, address fields, isDefault
customer_carts    customerId PK, warehouseCode, lines json [{productId, qty}]

orders            id, number unique (non-sequential), status, warehouseCode, customerId?, locale,
                  contact + address snapshot, subtotal/shipping/handling/paymentAdjust/total Cents,
                  paymentMethod (label snapshot), paymentDetails json (snapshot), paymentRef unique,
                  paidAt, autoCancelAt, remindersSent, stockTaken, affiliateId?, carrier, trackingNumber,
                  adminNote, ip
order_items       orderId, productId, sku, name, unitCents, listCents, qty, lineCents   (all snapshots)
order_events      orderId, fromStatus, toStatus, note, adminId, createdAt   (audit trail)
payment_submissions id, orderId, files json (1-3, in PRIVATE_DIR), txRef?, ip,
                  status PENDING|APPROVED|REJECTED, reason, adminNote, adminId, decidedAt
payment_method_changes id, methodId, adminId, before json, after json, createdAt

shipping_rules    id, warehouseCode, name, countries json ([] = all), minGrams, maxGrams?, minItems, maxItems?,
                  mode flat|per_item|per_weight, firstCents, additionalCents, stepGrams, freeOverCents?, sort, active

affiliates        id, customerId unique, code unique, status PENDING|APPROVED|REJECTED|SUSPENDED, commissionPercent,
                  website, audience, payoutDetails, adminNote
affiliate_clicks  id, affiliateId, landingPath, createdAt
affiliate_commissions id, affiliateId, orderId unique, baseCents, percent, amountCents, status EARNED|PAID|VOID, payoutId?
affiliate_payouts id, affiliateId, amountCents, method, reference, note, adminId

admins            id, email unique, passwordHash, lastLoginAt
settings          key PK, value json — announcement, contact, storeInbox, checkout {handlingPercent, minimumOrderCents},
                  paymentMethods, carriers, affiliate (program rules), hotProducts
```

### Payment method (setting)
```
{ id, type: crypto|bank|p2p|other, label, enabled,
  fields: crypto {coin, network, address, memo?} | bank {bankName, accountName, accountNumber, routing?, swift?, iban?}
        | p2p {service, handle, payeeName} | other {},
  instructions (markdown), adjustPercent (-50..50; negative = discount), updatedAt, updatedBy }
```
One coin on two networks = two methods ("USDT (TRC-20)", "USDT (ERC-20)").

### Order state machine
```
PENDING_PAYMENT ─(customer uploads proof)─► PAYMENT_SUBMITTED ─(admin approves)─► PAID ─► PROCESSING ─► SHIPPED ─► DELIVERED
       ▲                                         │
       └───────────(admin rejects + reason)──────┘
PENDING_PAYMENT / PAYMENT_SUBMITTED ─(admin)─► CANCELLED
PENDING_PAYMENT ─(14 days unpaid)─► CANCELLED (automatic)      PAID-or-later ─(admin)─► CANCELLED (restores stock, voids commission)
```
Every transition writes one `order_events` row. SHIPPED requires carrier + tracking number and sends the shipped email.

---

## 4. Business rules (server-enforced)

**Pricing and checkout**
1. Re-price every order on the server from `product_prices`; client prices are ignored.
2. One warehouse per order; destination country must be served by that warehouse.
3. Totals: `subtotal = Σ lines` → `shipping` from rules engine → `paymentAdjust = adjustPercent × subtotal` → `handling = ceil(handling% × (subtotal + shipping))` → `total`; refuse if `total < minimumOrder`. *(handling 5%, minimum $199: project-specific)*
4. Snapshot item names / SKU / prices, the payment method label and its details. Later edits never change past orders.
5. Checkout transaction: Zod → rate limit (5 / 10 min / IP) → honeypot → re-price → stock check (not decremented) → insert order + items + event → emails after the response → redirect to `/order/{number}?t=<HMAC token>`.
6. Payment reference: `PREFIX` + 8 random chars, unique.

**Shipping engine** — first active rule by `sort` matching warehouse, country, weight band and item-count band prices the shipment. Modes: flat, per item (first + additional), per weight step. Optional free-over threshold. No match = not orderable.

**Accounts**
- In-house auth: JWT cookie (jose), bcrypt cost 12, 30-day customer session that ends on password change; admin session 8 h.
- Google sign-in: OIDC code flow + PKCE, id_token verified against Google JWKS; hidden until env is set.
- **Guest orders link to an account by email only after the email is verified** (link or Google `email_verified`).
- Password reset link valid 1 hour.

**Payments (manual verification)**
- Proof is required; the thank-you page *is* the upload page (amount, reference, details with Copy, crypto QR rendered server-side, "check first/last 6 characters of the address" warning, auto-cancel date).
- Upload: signed order link or owner; only in `PENDING_PAYMENT`; 1-3 files, jpg/png/webp/pdf, ≤ 5 MB each / 10 MB total, file signature checked, stored in `PRIVATE_DIR`, rate limited. → `PAYMENT_SUBMITTED`, store inbox emailed.
- **Only an admin marks PAID.** Approve (one transaction): submission APPROVED, order PAID, counted stock decremented, commission earned, event; then payment-confirmed email.
- Reject needs a reason (amount short, wrong network, unreadable proof, no matching payment, other + note) → back to `PENDING_PAYMENT`, customer emailed; the 14-day clock is not reset.
- Unpaid orders do **not** reserve stock. If stock is short at approval, the admin chooses back-order (never below 0) or reject.
- Under/over-payment: the admin judges; no fixed tolerance. Prices stay in the store currency; no exchange-rate API.
- Transaction ID shown as a link to a public block explorer (link only).
- Changing payment details requires the admin password again, writes `payment_method_changes`, emails the store inbox (old → new, who, when), shows "last changed".
- Cron (daily, POST with `x-cron-secret`, idempotent): reminders day 3 and day 12, auto-cancel at day 14. Same check runs at most hourly when an admin opens the overview.

**Stock** — optional count per warehouse (`null` = not counted). Reaching 0 sets out of stock; crossing `lowStockThreshold` emails the store inbox. Cancel restores stock only if `stockTaken`.

**Affiliates** — apply when signed in + verified (+ program qualification rule); referral cookie 30 days, one click per new cookie; no self-referral (order email = affiliate's own); commission = percent × product subtotal (never shipping/handling), created on PAID, voided on cancel; hold period, payout minimum and payouts-per-month limit in the `affiliate` setting. *(10%, 30-day hold, $100 min, 3 per 30 days: project-specific)*

**Reviews / Q&A** — review only by a signed-in customer with a PAID-or-later order containing the product (verified = true), one per product; questions by anyone (honeypot + rate limit); everything starts PENDING.

**i18n** — in-house typed dictionaries + `[lang]` root segment read with `next/root-params`. Default locale unprefixed: proxy rewrites `/x` → `/en/x`, `/en/x` 301 → `/x`. Translate UI strings; content falls back to the default language unless an admin enters a translation (never machine-generated). hreflang + per-locale canonical on every page and in the sitemap (one `<url>` per language).

---

## 5. Routes

Storefront (each also under every locale prefix):
`/login/` · `/register/` · `/forgot-password/` · `/reset-password/?t=` · `/account/` · `/account/verify/?t=` · `/account/affiliate/` · `/auth/google/` + `/callback/` (not localised, noindex) · `/cart/` · `/checkout/` · `/order/[number]/?t=` · `/help/shipping/#track-order` · `?ref=CODE` on any page.

Admin (every page **and** action calls `requireAdmin()`, not only the proxy):
`/admin/` overview · `/admin/orders/` (+ `?status=PAYMENT_SUBMITTED` queue) · `/admin/orders/[id]` (+ `/proof/?f=` private file) · `/admin/products/[id]` (prices, stock, translations) · `/admin/shipping/` · `/admin/affiliates/[id]` · `/admin/reviews/` · `/admin/customers/` · `/admin/settings/` (payment methods, carriers, low-stock thresholds, contacts, checkout rules).

Other: `/api/cron/payments/` (404 without `CRON_SECRET`) · `sitemap.xml` · `robots.txt`.

---

## 6. Emails
Customer: order confirmation (with payment details + upload link), proof rejected (reason + link), reminders ×2, cancelled for non-payment, payment confirmed, shipped (carrier link), verify email, password reset.
Store inbox: new order, proof received, low stock, payment details changed.
No SMTP configured → written to `data/mail/*.eml`.

---

## 7. Security baseline
| Area | Control |
|---|---|
| Input | Zod on every action; unknown fields stripped; lengths capped |
| AuthZ | `requireAdmin()` / `requireCustomer()` inside every page and action |
| CSRF | Server Actions only (cron uses a secret header) |
| Abuse | Rate limits (login 5/15 min, checkout 5/10 min, public forms), honeypots |
| Uploads | Allow-list + magic-byte check, ≤ 5 MB, random names; public files in `UPLOAD_DIR`, proofs in `PRIVATE_DIR` served only by admin route and only for their own order |
| Order access | HMAC token of the order number (`AUTH_SECRET`), no enumeration |
| Sensitive settings | Password re-entry + audit log + email for payment details |
| Output | React escaping; markdown without raw HTML |
| Headers | nosniff, X-Frame-Options DENY, strict referrer, minimal Permissions-Policy, HSTS |
| Data | Minimal PII; IP for abuse tracing only; backups include `PRIVATE_DIR` (keep private) |

---

## 8. Deployment and operations
- **Env:** `DATABASE_PATH`, `UPLOAD_DIR`, `PRIVATE_DIR`, `SITE_URL`, `AUTH_SECRET`, `ADMIN_EMAIL/PASSWORD` (seed only), `SMTP_*`, `MAIL_FROM`, `STORE_INBOX`, `GOOGLE_CLIENT_ID/SECRET` (optional), `CRON_SECRET`. `.env.example` lists all, no values.
- **Shared cPanel (no shell):** `output: "standalone"`; GitHub Actions builds and commits the bundle to a `deploy` branch; cPanel Git deploys it via `.cpanel.yml` and touches `tmp/restart.txt`; migrations at start; data in `~/<app>-data/`; first DB seeded locally and uploaded. Never "Run NPM Install".
- **VPS alternative:** Node LTS + PM2 + Caddy; `migrate` **before** `build` (pages prerender from the DB).
- One canonical host (proxy 301s www ↔ apex to `SITE_URL`).
- Daily cron for payments; nightly backup (`VACUUM INTO` + tar of uploads and private dir, 14 days, offsite).

---

## 9. Quality gates (before marking anything done)
`typecheck` + `lint` + `build` clean, plus scripted checks:
- `smoke` — every public URL, redirects (single hop), 404s, admin gate, locale and referral checks
- `check:pricing` — totals and shipping engine cases
- `check:v2` — stock take/restore, back-order floor, discount, snapshots, referral + self-referral, commission earn/void/hold/payout, verified-email order linking, 14-day date
- A browser run of the full flow: register → product → cart → checkout → upload proof → admin reject → re-upload → approve → PAID → cron reminder/auto-cancel.

---

## 10. Reuse checklist for a new project
1. Replace *(project-specific)* values: brand, domain, currency, handling %, minimum order, warehouses and countries, affiliate rules, locales, payment methods, carriers, contact links.
2. Keep the rules in §4 as written; they are the approved behaviour.
3. Decide per module (§1) whether it ships; drop tables and routes for modules you skip.
4. Write the project's own decisions log (like docs/09) and record every deviation from this blueprint there.
