import type { PaymentFields, PaymentMethod, PaymentType } from "./settings-schema";

// Payments v2.1 (docs/10 "v2.1"): typed methods, the snapshot stored on each order, rejection reasons,
// block-explorer links and the timing of reminders and auto-cancel. No provider, no rate API.

/** Detail fields shown for each type, in display order. */
export const TYPE_FIELDS: Record<PaymentType, (keyof PaymentFields)[]> = {
  crypto: ["coin", "network", "address", "memo"],
  bank: ["bankName", "accountName", "accountNumber", "routing", "swift", "iban"],
  p2p: ["service", "handle", "payeeName"],
  other: [],
};

/** Fields that must be filled before a method of that type can be saved. */
export const REQUIRED_FIELDS: Record<PaymentType, (keyof PaymentFields)[]> = {
  crypto: ["coin", "network", "address"],
  bank: ["bankName", "accountName", "accountNumber"],
  p2p: ["service", "handle", "payeeName"],
  other: [],
};

/** Values the customer copies (shown with a Copy button and a monospace font). */
export const COPY_FIELDS = new Set<keyof PaymentFields>(["address", "memo", "accountNumber", "routing", "swift", "iban", "handle"]);

/** English labels (admin and emails). The storefront uses the same keys under `order.f.*`. */
export const FIELD_LABELS: Record<keyof PaymentFields, string> = {
  coin: "Coin",
  network: "Network",
  address: "Wallet address",
  memo: "Memo / tag",
  bankName: "Bank",
  accountName: "Account name",
  accountNumber: "Account number",
  routing: "Routing number",
  swift: "SWIFT / BIC",
  iban: "IBAN",
  service: "Service",
  handle: "Send to",
  payeeName: "Name",
};

export const TYPE_LABELS: Record<PaymentType, string> = {
  crypto: "Crypto",
  bank: "Bank transfer / ACH / wire",
  p2p: "Zelle, Cash App, Venmo…",
  other: "Other (text only)",
};

/** Networks offered in the admin, with the public explorer used to open a transaction (a link, never an API call). */
export const NETWORKS: { name: string; tx: string | null }[] = [
  { name: "Bitcoin", tx: "https://mempool.space/tx/{tx}" },
  { name: "Ethereum (ERC-20)", tx: "https://etherscan.io/tx/{tx}" },
  { name: "Tron (TRC-20)", tx: "https://tronscan.org/#/transaction/{tx}" },
  { name: "BNB Smart Chain (BEP-20)", tx: "https://bscscan.com/tx/{tx}" },
  { name: "Solana", tx: "https://solscan.io/tx/{tx}" },
  { name: "Polygon", tx: "https://polygonscan.com/tx/{tx}" },
  { name: "Base", tx: "https://basescan.org/tx/{tx}" },
  { name: "Arbitrum", tx: "https://arbiscan.io/tx/{tx}" },
  { name: "Litecoin", tx: "https://blockchair.com/litecoin/transaction/{tx}" },
  { name: "Other", tx: null },
];

/** Explorer link for a transaction id, or null when the network has none or the id does not look like a hash. */
export function explorerUrl(network: string, tx: string): string | null {
  const t = tx.trim();
  if (!/^(0x)?[A-Za-z0-9]{32,100}$/.test(t)) return null;
  const n = NETWORKS.find((x) => x.name === network);
  return n?.tx ? n.tx.replace("{tx}", encodeURIComponent(t)) : null;
}

/** What the customer was told to pay with, stored on the order at checkout (docs/10: `orders.paymentDetails`). */
export type PaymentSnapshot = Pick<PaymentMethod, "type" | "label" | "fields" | "instructions" | "adjustPercent">;

export const snapshotOf = (m: PaymentMethod): PaymentSnapshot => ({
  type: m.type,
  label: m.label,
  fields: m.fields,
  instructions: m.instructions,
  adjustPercent: m.adjustPercent,
});

export function parseSnapshot(json: string | null | undefined): PaymentSnapshot | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as PaymentSnapshot;
  } catch {
    return null;
  }
}

/** Filled detail rows of a method, in display order. */
export function detailRows(s: Pick<PaymentSnapshot, "type" | "fields">) {
  return TYPE_FIELDS[s.type]
    .filter((k) => s.fields[k])
    .map((k) => ({ key: k, label: FIELD_LABELS[k], value: s.fields[k], copy: COPY_FIELDS.has(k) }));
}

/** Plain-text block for emails: label, details, extra instructions. */
export function paymentText(s: PaymentSnapshot | null, fallbackInstructions: string): string {
  if (!s) return fallbackInstructions;
  return [...detailRows(s).map((r) => `${r.label}: ${r.value}`), s.instructions].filter(Boolean).join("\n");
}

/** Method discount (negative) or fee (positive) on the product subtotal, in cents. */
export const adjustCents = (subtotalCents: number, percent: number) => Math.round((subtotalCents * percent) / 100);

/** Missing required fields of a method, as labels (empty = valid). */
export function missingFields(m: Pick<PaymentMethod, "type" | "fields" | "instructions">): string[] {
  const missing = REQUIRED_FIELDS[m.type].filter((k) => !m.fields[k]).map((k) => FIELD_LABELS[k]);
  if (m.type === "other" && !m.instructions.trim()) missing.push("Instructions");
  return missing;
}

/** Why an admin rejected a proof. The customer sees the matching `order.reason.*` text. */
export const REJECT_REASONS = {
  amount_short: "Amount received is less than the order total",
  wrong_network: "Sent on the wrong network or to the wrong account",
  unreadable: "Proof is unreadable or incomplete",
  no_payment: "No matching payment received",
  other: "Other (see note)",
} as const;
export type RejectReason = keyof typeof REJECT_REASONS;

/** Reminder days and auto-cancel (docs/10 P9). */
export const PAYMENT_TIMING = { reminderDays: [3, 12], cancelDays: 14 } as const;
export const DAY_MS = 86_400_000;

/** Upload limits for customer proofs. Server Actions body limit is set to match in next.config.ts. */
export const PROOF_LIMITS = { files: 3, totalBytes: 10 * 1024 * 1024 } as const;
