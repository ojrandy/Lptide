"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type ReactNode } from "react";
import { changePassword, type FormState } from "@/lib/actions/auth";
import { saveAnnouncement, saveCarriers, saveCheckout, saveContacts, saveHotProducts, savePaymentMethods, saveWarehouse } from "@/lib/actions/admin-settings";
import { COPY_FIELDS, FIELD_LABELS, NETWORKS, REQUIRED_FIELDS, TYPE_FIELDS, TYPE_LABELS } from "@/lib/payments";
import { PAYMENT_TYPES, type Carrier, type PaymentFields, type PaymentMethod, type PaymentType } from "@/lib/settings-schema";
import { Button, Field, FormMessage, Input, Select, Textarea } from "./ui";

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

/** A settings card form: fields + save button + result message. */
function SettingsForm({ action, children, submit = "Save" }: { action: Action; children: ReactNode; submit?: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  // With JavaScript, onSubmit sends the data itself so React does not reset the fields: after an error (wrong password,
  // missing wallet address…) the admin keeps what they typed. `action` stays as the no-JS fallback (a POST to the
  // Server Action), so a form submitted before hydration never falls back to a GET with the password in the URL.
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="grid gap-3"
    >
      {children}
      <FormMessage state={state} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submit}
        </Button>
      </div>
    </form>
  );
}

export function AnnouncementForm({ value }: { value: { enabled: boolean; title: string; text: string } }) {
  return (
    <SettingsForm action={saveAnnouncement}>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="enabled" defaultChecked={value.enabled} /> Show the announcement bar
      </label>
      <Field label="Title (yellow, bold)">
        <Input name="title" defaultValue={value.title} maxLength={120} />
      </Field>
      <Field label="Text">
        <Textarea name="text" defaultValue={value.text} maxLength={1000} />
      </Field>
    </SettingsForm>
  );
}

const EMPTY_FIELDS = Object.fromEntries(Object.keys(FIELD_LABELS).map((k) => [k, ""])) as PaymentFields;

/** Payment methods (docs/10 v2.1): one card per method, fields by type, password to save. */
export function PaymentMethodsForm({ methods }: { methods: PaymentMethod[] }) {
  // Existing methods + one empty card to add a method.
  const blank: PaymentMethod = {
    id: `method-${methods.length + 1}`,
    type: "crypto",
    label: "",
    instructions: "",
    enabled: true,
    fields: EMPTY_FIELDS,
    adjustPercent: 0,
    updatedAt: null,
    updatedBy: "",
  };
  const rows = methods.length < 10 ? [...methods, blank] : methods;
  return (
    <SettingsForm action={savePaymentMethods} submit="Save payment methods">
      <p className="text-xs text-slate-500">
        Customers see the enabled methods at checkout. After ordering they get the details below, the amount and the order&apos;s payment
        reference, and upload a proof of payment. Clear a label to remove a method. One coin on two networks = two methods (e.g. USDT
        TRC-20 and USDT ERC-20).
      </p>
      <input type="hidden" name="pmCount" value={rows.length} />
      {rows.map((m, i) => (
        <PaymentMethodCard key={`${m.id}-${i}`} m={m} i={i} isNew={i === methods.length} />
      ))}
      <Field label="Your admin password" hint="Required to save. Every change is logged and emailed to the store inbox.">
        <Input name="currentPassword" type="password" autoComplete="current-password" required className="max-w-xs" />
      </Field>
    </SettingsForm>
  );
}

function PaymentMethodCard({ m, i, isNew }: { m: PaymentMethod; i: number; isNew: boolean }) {
  const [type, setType] = useState<PaymentType>(m.type);
  const n = (k: string) => `pm-${i}-${k}`;
  return (
    <fieldset className="grid gap-2 rounded-md border border-slate-200 p-3">
      <legend className="px-1 text-xs font-medium text-slate-600">
        {isNew ? "Add a method" : m.label}
        {m.updatedAt && (
          <span className="ml-2 font-normal text-slate-400">
            last changed {new Date(m.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
            {m.updatedBy && ` by ${m.updatedBy}`}
          </span>
        )}
      </legend>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_2fr]">
        <Field label="Type">
          <Select name={n("type")} value={type} onChange={(e) => setType(e.target.value as PaymentType)}>
            {PAYMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Id">
          <Input name={n("id")} defaultValue={m.id} maxLength={30} className="font-mono" />
        </Field>
        <Field label="Name shown to customers">
          <Input name={n("label")} defaultValue={m.label} maxLength={80} placeholder={PLACEHOLDER[type]} />
        </Field>
      </div>
      {TYPE_FIELDS[type].length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {TYPE_FIELDS[type].map((k) => (
            <Field key={k} label={`${FIELD_LABELS[k]}${REQUIRED_FIELDS[type].includes(k) ? "" : " (optional)"}`}>
              {k === "network" ? (
                <Select name={n(`f-${k}`)} defaultValue={m.fields.network || ""}>
                  <option value="">Choose…</option>
                  {NETWORKS.map((x) => (
                    <option key={x.name}>{x.name}</option>
                  ))}
                </Select>
              ) : (
                <Input
                  name={n(`f-${k}`)}
                  defaultValue={m.fields[k]}
                  maxLength={200}
                  className={COPY_FIELDS.has(k) ? "font-mono text-xs" : ""}
                  placeholder={FIELD_PLACEHOLDER[k]}
                />
              )}
            </Field>
          ))}
        </div>
      )}
      <Field label={type === "other" ? "Instructions (Markdown)" : "Extra instructions (Markdown, optional)"}>
        <Textarea name={n("instructions")} defaultValue={m.instructions} maxLength={5000} className="min-h-20 font-mono text-xs" />
      </Field>
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Discount (−) or fee (+), % of products" hint="0 = none. Applied at checkout.">
          <Input name={n("adjust")} type="number" min={-50} max={50} step={1} defaultValue={m.adjustPercent} className="w-28" />
        </Field>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name={n("enabled")} defaultChecked={m.enabled} /> Enabled
        </label>
      </div>
    </fieldset>
  );
}

const PLACEHOLDER: Record<PaymentType, string> = {
  crypto: "e.g. USDT (TRC-20)",
  bank: "e.g. Bank transfer (USD)",
  p2p: "e.g. Zelle",
  other: "e.g. Pay on invoice",
};
const FIELD_PLACEHOLDER: Partial<Record<keyof PaymentFields, string>> = {
  coin: "BTC, ETH, USDC, USDT…",
  service: "Zelle, Cash App, Venmo…",
  handle: "email, phone or $cashtag",
};

export function CarriersForm({ carriers }: { carriers: Carrier[] }) {
  return (
    <SettingsForm action={saveCarriers}>
      <Field label="Carriers" hint="One per line: code | Name | tracking URL with {number}. Used when marking orders shipped, in emails and on the tracking panel.">
        <Textarea
          name="carriers"
          defaultValue={carriers.map((c) => `${c.code} | ${c.name} | ${c.trackingUrl}`).join("\n")}
          className="min-h-40 font-mono text-xs"
        />
      </Field>
    </SettingsForm>
  );
}

export function CheckoutRulesForm({ value }: { value: { handlingPercent: number; minimumOrderCents: number; paymentNote: string } }) {
  return (
    <SettingsForm action={saveCheckout}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Handling fee (%)" hint="Of products + shipping, rounded up to whole dollars.">
          <Input name="handlingPercent" type="number" min={0} max={50} step={1} defaultValue={value.handlingPercent} />
        </Field>
        <Field label="Order minimum (USD)" hint="Compared with the order total. 0 = no minimum.">
          <Input name="minimum" defaultValue={(value.minimumOrderCents / 100).toFixed(2)} inputMode="decimal" />
        </Field>
      </div>
      <Field label="Payment note under the cart summary">
        <Input name="paymentNote" defaultValue={value.paymentNote} maxLength={200} />
      </Field>
    </SettingsForm>
  );
}

type Warehouse = { code: string; name: string; tagline: string; active: boolean; countries: string[]; lowStockThreshold: number };

export function WarehouseForm({ w }: { w: Warehouse }) {
  return (
    <SettingsForm action={saveWarehouse}>
      <input type="hidden" name="code" value={w.code} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name">
          <Input name="name" defaultValue={w.name} maxLength={80} />
        </Field>
        <Field label="Header line">
          <Input name="tagline" defaultValue={w.tagline} maxLength={120} />
        </Field>
        <Field label="Low-stock alert at" hint="Counted stock at or below this emails the store inbox.">
          <Input name="lowStockThreshold" type="number" min={0} max={10000} defaultValue={w.lowStockThreshold} />
        </Field>
      </div>
      <p className="text-xs text-slate-500">
        Ships to: {w.countries.join(", ")}. Shipping fees: <Link href="/admin/shipping/" className="text-navy underline">Shipping rules</Link>.
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={w.active} /> Active (shown in the store and accepts orders)
      </label>
    </SettingsForm>
  );
}

type Contact = { email: string; phone: string; telegram: string; telegramAdmins: string[]; whatsapp: string };

export function ContactsForm({ contact, storeInbox }: { contact: Contact; storeInbox: string }) {
  return (
    <SettingsForm action={saveContacts}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Store inbox" hint="Receives a copy of every new order.">
          <Input name="storeInbox" type="email" defaultValue={storeInbox} maxLength={200} required />
        </Field>
        <Field label="Support email (footer, emails)">
          <Input name="email" type="email" defaultValue={contact.email} maxLength={200} />
        </Field>
        <Field label="Phone">
          <Input name="phone" defaultValue={contact.phone} maxLength={40} />
        </Field>
        <Field label="Telegram link">
          <Input name="telegram" defaultValue={contact.telegram} maxLength={300} placeholder="https://t.me/…" />
        </Field>
        <Field label="Telegram admins" hint="Separated by spaces or commas.">
          <Input name="telegramAdmins" defaultValue={contact.telegramAdmins.join(" ")} maxLength={300} />
        </Field>
        <Field label="WhatsApp link">
          <Input name="whatsapp" defaultValue={contact.whatsapp} maxLength={300} placeholder="https://wa.me/…" />
        </Field>
      </div>
    </SettingsForm>
  );
}

export function HotProductsForm({ skus }: { skus: string[] }) {
  return (
    <SettingsForm action={saveHotProducts}>
      <Field label="SKUs in display order" hint="Each warehouse shows the first 10 of these that it sells.">
        <Textarea name="skus" defaultValue={skus.join(", ")} className="min-h-16 font-mono text-xs" />
      </Field>
    </SettingsForm>
  );
}

export function PasswordForm() {
  return (
    <SettingsForm action={changePassword} submit="Change password">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Current password">
          <Input name="current" type="password" autoComplete="current-password" required />
        </Field>
        <Field label="New password" hint="At least 12 characters.">
          <Input name="next" type="password" autoComplete="new-password" required minLength={12} />
        </Field>
        <Field label="Repeat new password">
          <Input name="confirm" type="password" autoComplete="new-password" required minLength={12} />
        </Field>
      </div>
    </SettingsForm>
  );
}
