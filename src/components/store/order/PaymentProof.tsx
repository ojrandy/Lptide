"use client";

import { useActionState, useState } from "react";
import { useI18n } from "@/i18n/client";
import { submitPaymentProof, type ProofState } from "@/lib/actions/payment-proof";

/** A payment detail the customer copies (wallet address, account number…). */
export function CopyValue({ value }: { value: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <span className="lp-pay-copy">
      <code>{value}</code>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          } catch {
            /* clipboard blocked: the value stays selectable */
          }
        }}
      >
        {done ? t("order.copied") : t("order.copy")}
      </button>
    </span>
  );
}

/** Upload form for the proof of payment (docs/10 P8): files + optional transaction id or sender name. */
export function ProofForm({ number, token, crypto }: { number: string; token: string; crypto: boolean }) {
  const { t, locale } = useI18n();
  const [state, action, pending] = useActionState<ProofState, FormData>(submitPaymentProof, {});
  return (
    <form action={action} className="lp-pay-form">
      <input type="hidden" name="number" value={number} />
      <input type="hidden" name="t" value={token} />
      <input type="hidden" name="locale" value={locale} />
      <label className="lp-field">
        <span>{t("order.proof.files")}</span>
        <input type="file" name="proof" multiple required accept="image/jpeg,image/png,image/webp,application/pdf" />
        <span className="lp-pay-hint">{t("order.proof.hint")}</span>
      </label>
      <label className="lp-field">
        <span>{crypto ? t("order.proof.txRefCrypto") : t("order.proof.txRefOther")}</span>
        <input type="text" name="txRef" maxLength={200} autoComplete="off" />
      </label>
      {state.error && (
        <p className="cart-unavailable-summary" role="alert">
          {state.error}
        </p>
      )}
      <button className="checkout-button" type="submit" disabled={pending}>
        {pending ? t("order.proof.sending") : t("order.proof.submit")}
      </button>
    </form>
  );
}
