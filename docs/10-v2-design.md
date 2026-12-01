# 10 — v2 design (schema, routes, decisions)

Covers prompt.md V2-1 … V2-5. Written 2026-11-21 before coding (each V2 prompt asks for the schema and route
proposal first; the owner asked to do all of v2 in one go, so this doc is the proposal and the record).
All v2 schema changes are in one migration, `drizzle/0003_*`, which also moves existing data. Nothing in v1 URLs changes.

## What the live site actually does (checked 2026-11-21)
- `/es/...` and `/pt/...` show the **English** page and product content. Only the third-party support chat widget is
  translated. So v2 translates the store's UI strings (header, footer, cart, checkout, account, product buy box,
  forms). Page copy and product content stay English unless an admin enters a translation (per product,
  `product_translations`), and fall back to English otherwise. We do not machine-generate product content
  (CLAUDE.md: never invent product facts).
- The live chat widget is a third-party embed. v2 ships a first-party Telegram/WhatsApp/email support widget, with no
  third-party script.

## Decisions
| # | Decision | Why |
|---|---|---|
| V1 | Customer auth is in-house (jose JWT cookie `lp_customer`, bcryptjs, Google OpenID Connect code flow with PKCE, id_token verified with jose against Google's JWKS) instead of Auth.js. | Auth.js v5 is still beta, and its Drizzle adapter does not support the `sqlite-proxy` driver we must use (doc 09: node:sqlite). The admin already uses the same building blocks, so no new packages are needed. |
| V2 | Orders are linked to an account by email **only after the email is verified**: through the verification link, or by Google with `email_verified`. | Otherwise anyone could register with someone else's email and read their order history. |
| V3 | i18n is an in-house typed dictionary (`src/i18n/`) plus a `[lang]` root segment read with `next/root-params`, instead of next-intl. | next-intl 4.15 depends on `@swc/core` and `@parcel/watcher` (native addons). Windows Application Control blocks those on the dev machine (doc 09). Next 16 documents this exact pattern. |
| V4 | English stays unprefixed. `proxy.ts` rewrites `/x` → `/en/x` internally; `/es/x` and `/pt/x` are served as-is; `/en/x` 301 → `/x`. | Public URLs are unchanged (CLAUDE.md), and `/es` `/pt` now serve real pages instead of the v1 302. |
| V5 | Payment providers are **not** integrated. Payment methods are admin-editable (label, instructions). Each order gets a payment reference, and the admin marks it paid with an optional proof file. | The client has not confirmed a provider (B4). A crypto-invoice integration needs their account and API keys. The data model has a `paymentMethod` per order, so a provider can be added later. |
| V6 | Carrier tracking is links only (admin-editable carrier list with a URL template), plus a local lookup of tracking numbers. No carrier APIs. | No carrier accounts. This matches the live panel copy ("checks the local shipment record first"). |
| V7 | Stock becomes countable but optional: `product_prices.stockQty` (null = not counted, as in v1). Orders decrement it and cancellations put it back. Reaching 0 sets out-of-stock. Crossing the warehouse's `lowStockThreshold` emails the store inbox. | Low-stock alerts need quantities. Null keeps v1 behaviour for products nobody counts. |
| V8 | Reviews and Q&A move from JSON columns to tables (the migration copies them as `source='import'`, approved). The displayed rating and "N ratings" counts stay the stored display values (doc 01 open question 4). | The prompt asks for tables. The counts do not match the stored reviews on live either. |
| V9 | Proof-of-payment files are stored in `PRIVATE_DIR` (default `./data/private`), never under `UPLOAD_DIR`, and are served only by an admin-gated route. | `/uploads/*` is public. |
| V10 | Shipping: the first active rule (by `sort`) that matches warehouse, country, weight band and item-count band prices the order. No matching rule means the cart cannot be ordered, with a clear message. The migration converts every v1 warehouse rule (and its country overrides) into rules, so fees are unchanged on day one. | "Replace the flat fee with rules", existing orders unaffected (their amounts are snapshots). |

## Schema (migration 0003)
```
customers            id, email unique (lowercase), name, passwordHash null, googleSub unique null,
                     emailVerifiedAt null, createdAt, lastLoginAt
customer_addresses   id, customerId FK cascade, label, name, phone, country, addressLine1, addressLine2, city,
                     region, postalCode, isDefault, createdAt
customer_carts       customerId PK FK cascade, warehouseCode null, lines json [{productId, qty}], updatedAt
orders  (+)          customerId null FK set null, paymentMethod text '', paymentRef text unique null,
                     paidAt null, paymentProof text null, affiliateId null FK set null, locale text 'en'
shipping_rules       id, warehouseCode FK, name, countries json [] (empty = every country the warehouse serves),
                     minGrams 0, maxGrams null, minItems 1, maxItems null,
                     mode flat|per_item|per_weight, firstCents, additionalCents, stepGrams,
                     freeOverCents null (subtotal ≥ → free), sort, active
warehouses (+)       lowStockThreshold int 5
product_prices (+)   stockQty int null
affiliates           id, customerId FK unique, code unique, status PENDING|APPROVED|REJECTED|SUSPENDED,
                     commissionPercent int 10, website, audience, payoutDetails, adminNote, createdAt, decidedAt
affiliate_clicks     id, affiliateId FK cascade, landingPath, createdAt
affiliate_commissions id, affiliateId FK, orderId FK unique, baseCents (order subtotal), percent, amountCents,
                     status EARNED|PAID|VOID, payoutId null, createdAt
affiliate_payouts    id, affiliateId FK, amountCents, method, reference, note, adminId, createdAt
product_reviews      id, productId FK cascade, customerId null, orderId null, authorName, rating 1-5, title, content,
                     reviewDate (YYYY-MM-DD), verified, status PENDING|APPROVED|REJECTED, source import|customer,
                     sort, createdAt
product_questions    id, productId FK cascade, customerId null, authorName, email, question, answer,
                     status PENDING|APPROVED|REJECTED, source import|customer, sort, createdAt, answeredAt
product_translations productId FK cascade + locale (PK), name, subtitle, description
products (−)         reviews, qa columns dropped after the copy
settings (+ keys)    paymentMethods [{id,label,instructions,enabled}], carriers [{code,name,trackingUrl}]
```

## Routes
Storefront. Every page below also exists under `/es` and `/pt`.
| Path | What |
|---|---|
| `/login/` | Sign in (email + password, Google) + the v1 order lookup |
| `/register/` | Create an account (verification email) |
| `/forgot-password/`, `/reset-password/?t=` | Password reset by email link (1 hour) |
| `/account/` | Signed in: order history, addresses, affiliate entry. Signed out: same page as `/login/` (v1 behaviour) |
| `/account/verify/?t=` | Email verification; links past orders |
| `/account/affiliate/` | Apply (form) or the affiliate dashboard (link, clicks, orders, commission, payouts) |
| `/auth/google/`, `/auth/google/callback/` | OAuth route handlers (not localised, not indexed) |
| `?ref=CODE` on any page | Sets `lp_ref` (30 days), counts one click per new cookie |
| `/help/shipping/#track-order` | Order numbers → order lookup. Tracking numbers → local record (status + carrier link) or the carrier page |

Admin (all gated by `requireAdmin()`):
| Path | What |
|---|---|
| `/admin/shipping/` | Rules CRUD per warehouse + "preview a cart" tester |
| `/admin/affiliates/`, `/admin/affiliates/[id]/` | Applications, approve/reject, commission %, commissions, payout log |
| `/admin/reviews/` | Moderation queue: reviews and questions (approve, reject, answer, delete) |
| `/admin/customers/` | Customer list (search, orders count) |
| `/admin/orders/[id]/proof/` | Serves the payment proof file (admin only) |
| `/admin/products/[id]` (+) | Stock quantities, translations (es/pt) |
| `/admin/settings/` (+) | Payment methods, carriers, low-stock threshold per warehouse |

## Server rules added
- Checkout: payment method must be an enabled one. `paymentRef` = `LP` + 8 random chars (unique). Shipping comes from
  the rules engine. Stock is checked and decremented in the same transaction. The affiliate comes from the `lp_ref`
  cookie, ignored when the order email is the affiliate's own. The customer id comes from the session.
- PAID transition: optional proof upload (jpg/png/webp/pdf ≤ 5 MB, signature-checked) and a transaction note. It
  creates the affiliate commission (percent × subtotal; never on shipping or handling).
  CANCELLED: voids an unpaid commission and returns counted stock.
- Reviews: only a signed-in customer with a PAID-or-later order containing the product can submit (verified = true).
  One review per product per customer. Questions: anyone, with honeypot and rate limit. Everything starts PENDING.
- Every new action: Zod → (requireAdmin | requireCustomer where relevant) → rate limit for public forms.

## v2.1 — Payment methods and customer proof of payment (designed and built 2026-12-01)
Goal: the customer can pay without talking to anyone. The admin turns payment methods on or off and fills in each
method's details (for example a Bitcoin address and its network). The customer sends the payment and uploads a
screenshot or receipt. The admin checks it and marks the order paid. This replaces the "optional proof, uploaded by the
admin" part of V5/V9. No payment provider is integrated (B9 still open).

### Decisions
| # | Decision | Why |
|---|---|---|
| P1 | Only an admin can mark an order PAID. A customer upload moves the order to `PAYMENT_SUBMITTED` and nothing more. The admin checks the wallet or bank account (outside the system) before approving. | A screenshot or receipt is easy to fake. It tells the admin where to look; it does not prove payment by itself. |
| P2 | Changing payment details asks for the admin password again, emails the store inbox (old → new, which admin, when), adds a row to a change log, and each method shows "last changed". | A compromised admin account could quietly swap the wallet address and receive every payment. This is the main risk of the feature. |
| P3 | Prices stay in USD. For crypto the customer sends the equivalent at the time of payment. No exchange-rate API. | No new third-party service (CLAUDE.md). The admin checks the amount (P6). |
| P4 | Under the payment details, the order page tells the customer to check that the first and last 6 characters of a pasted address match. | Clipboard-hijacking malware replaces copied wallet addresses. |
| P5 | **Unpaid orders do not reserve stock.** Checkout still refuses items that are out of stock at that moment, but counted stock (V7) is decremented when the admin approves the payment, not at checkout. If stock is too low at approval, the admin is warned and chooses: approve anyway (back-order) or reject. Any refund happens outside the system. | Client decision: an unpaid order should not hold stock for 14 days. Changes V7. |
| P6 | Underpaid → reject with reason "amount short". Overpaid → approve with a note. There is no fixed % tolerance: the admin decides whether the amount received covers the order total. | Client decision. |
| P7 | Method types: `crypto`, `bank` (bank transfer / ACH / wire), `p2p` (Zelle, Cash App, Venmo and similar), `other` (free text only). Every type is available, and the admin turns each method on or off. One coin on two networks is two methods (for example "USDT (TRC-20)" and "USDT (ERC-20)"). | Client decision. Funds sent on the wrong network are usually lost, so the network is part of the method's name. |
| P8 | Proof is **required**. The thank-you screen after checkout is the upload screen (one minimal page, not an extra step). The confirmation email links back to the same page. | Client decision: fewest steps, no conversation needed. |
| P9 | Orders still unpaid after **14 days** (`PENDING_PAYMENT`, including rejected ones) are cancelled automatically. Reminder emails on day 3 and day 12. A daily cPanel cron job calls a secret-protected route. As a fallback, the same check runs when an admin opens the overview. | Client decision (14 days). Shared cPanel has cron but no shell (doc 09, 2026-11-21). |
| P10 | Optional discount or fee per method, as a % of the product subtotal (negative = discount, 0 = none). The admin sets it. Checkout re-computes it on the server like every other price, and the order stores it. | Client decision. Money rules unchanged (integer cents, server pricing). |
| P11 | The admin verifies payments. Each decision records which admin made it. | Client decision. Ready for more than one admin later. |
| P12 | If the customer gives a transaction ID, the admin sees it as a link to a public block explorer for that network. Only a link, not an API call. | Faster checking with no new service. |

### Order states
```
PENDING_PAYMENT ──(customer uploads proof)──► PAYMENT_SUBMITTED ──(admin approves)──► PAID ──► PROCESSING ──► SHIPPED ──► DELIVERED
       ▲                                              │
       └──────────────(admin rejects + reason)────────┘
PENDING_PAYMENT / PAYMENT_SUBMITTED ──(admin)──► CANCELLED
PENDING_PAYMENT ──(14 days, no approved payment)──► CANCELLED (automatic)
```
- The customer can upload only in `PENDING_PAYMENT` (a rejection puts the order back there).
- `PAYMENT_SUBMITTED` is never cancelled automatically: the admin has to decide.
- Cancelling an unpaid order no longer touches stock (P5). Cancelling a PAID-or-later order restores counted stock and voids the commission, as today.

### Schema (one migration)
```
settings.paymentMethods  [{ id, type crypto|bank|p2p|other, label, enabled, sort,
                            fields: crypto  {coin, network, address, memo?}
                                    bank    {bankName, accountName, accountNumber, routing?, swift?, iban?}
                                    p2p     {service, handle, payeeName}
                                    other   {}
                            instructions (markdown, extra text), adjustPercent int (-50..50, 0 = none),
                            updatedAt, updatedBy }]
                         Existing methods become type `other` and keep their instructions.
orders (+)               status adds PAYMENT_SUBMITTED; paymentAdjustCents int 0 (P10 snapshot);
                         paymentDetails json (snapshot of the method's fields at checkout, so a later change does
                         not alter what this customer was told to pay); autoCancelAt; remindersSent int 0
payment_submissions      id, orderId FK cascade, files json [names in PRIVATE_DIR] (1-3), txId null,
                         amountNote null, senderName null, ip, createdAt,
                         status PENDING|APPROVED|REJECTED, reason null, adminId null, decidedAt null
payment_method_changes   id, methodId, adminId, before json, after json, createdAt
```
`orders.paymentProof` (V9) stays for proofs attached the old way. New files are recorded in `payment_submissions`.

### Routes
| Path | What |
|---|---|
| `/order/[number]/` (+) | Signed link (`src/lib/order-token.ts`) or the signed-in owner. In `PENDING_PAYMENT`: amount, reference, method details with Copy buttons, a QR code for crypto (generated on the server, no third-party service), the address warning (P4) and the upload form. In `PAYMENT_SUBMITTED`: "We received your proof and will email you once it is confirmed." After a rejection: the reason and the upload form again. From PAID on: the existing status view. |
| `/admin/orders/?status=PAYMENT_SUBMITTED` | Verification queue. Its count shows in the sidebar and on the overview. |
| `/admin/orders/[id]` (+) | Payment card: expected amount, method snapshot, submissions with file preview, transaction ID + explorer link, Approve / Reject (reason list + note), stock warning (P5). |
| `/admin/orders/[id]/proof/[file]` | Serves a submission file (admin only; replaces `/proof/`). |
| `/admin/settings/` (+) | Payment methods by type, password re-entry on save, "last changed", change log. |
| `/api/cron/payments` | Reminders + auto-cancel (P9). POST with a `CRON_SECRET` header, idempotent. `CRON_SECRET` goes in `.env.example`. |

### Server rules
- Upload: order token or the signed-in owner; order must be `PENDING_PAYMENT`; 1-3 files, jpg/png/webp/pdf ≤ 5 MB each, file signature checked (as V9), stored in `PRIVATE_DIR`; rate limit per order and per IP; Zod on the text fields. Creates a PENDING submission, moves the order to `PAYMENT_SUBMITTED`, logs an order event and emails the store inbox.
- Approve (`requireAdmin`): order must be `PAYMENT_SUBMITTED`. In one transaction: submission → APPROVED, order → PAID with `paidAt`, counted stock decremented (P5; the warning is shown before confirming), affiliate commission earned, order event. Then the payment-confirmed email.
- Reject (`requireAdmin`): a reason is required (amount short, wrong network, unreadable proof, no matching payment, other + note). Submission → REJECTED, order → `PENDING_PAYMENT`, order event, email to the customer with the reason and the upload link. The 14-day clock is not reset.
- Save payment methods (`requireAdmin` + password check): Zod per type; a crypto address must be non-empty with no spaces; writes `payment_method_changes`; emails the store inbox.
- Checkout: method must be enabled; `paymentAdjustCents` computed on the server; `paymentDetails` snapshot stored; stock checked but **not** decremented; `autoCancelAt` = created + 14 days.
- Cron: reminder on day 3 and day 12 (`remindersSent` prevents repeats). Cancels `PENDING_PAYMENT` orders past `autoCancelAt`, with an order event and an email.

### Emails
New: proof received (store inbox), proof rejected (customer), payment reminder ×2 (customer), order cancelled for non-payment (customer), payment details changed (store inbox). The order confirmation now includes the method details and the upload link. Payment confirmed: unchanged.

### Changes made while building (2026-12-01)
- `payment_submissions` keeps one optional `txRef` (transaction hash for crypto, sender name / transfer reference
  otherwise) instead of separate txId / amountNote / senderName fields, to keep the upload form minimal. Plus `adminNote`.
- Methods have no `sort` field: the order in Settings is the display order.
- `orders.stockTaken` (new): stock is restored on cancel only if it was taken. The migration sets it for every
  non-cancelled order placed before v2.1 (those took stock at checkout).
- Orders placed before v2.1 have no `autoCancelAt`, so they are never cancelled automatically.
- Proof files: `/admin/orders/[id]/proof/?f=<file>`, served only when the file belongs to that order (the old
  `/proof/` without `?f` still serves the admin-attached proof).
- The order page is opened by its signed link only (as before); a signed-in customer reaches it from /account/.
- Back-order approval never takes counted stock below 0.
- QR codes: `qrcode-generator` (pure JS, no dependencies, MIT), rendered to inline SVG on the server.
- Upload limits: up to 3 files, 5 MB each, 10 MB in total; Server Actions body limit raised to 11 MB.
- Admin settings forms submit through onSubmit so fields are not cleared after an error; the form keeps `action` as the
  no-JS fallback (POST), so the password can never end up in a URL.

### Developer defaults (change here if the client prefers otherwise)
Reminders on day 3 and day 12, a daily cron, and "approve anyway" for back-orders. The client set the 14 days. The client still has to enter the real wallet / bank / Zelle details in Settings (B4).
