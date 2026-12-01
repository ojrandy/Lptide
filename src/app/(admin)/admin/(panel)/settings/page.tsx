import { asc, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import {
  AnnouncementForm,
  CarriersForm,
  CheckoutRulesForm,
  ContactsForm,
  HotProductsForm,
  PasswordForm,
  PaymentMethodsForm,
  WarehouseForm,
} from "@/components/admin/SettingsForms";
import { Card, PageHeader } from "@/components/admin/ui";
import { dateTime } from "@/components/admin/format";
import { db, sqlite } from "@/db";
import { products, warehouses } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/queries/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const [settings, whs] = await Promise.all([getSettings(), db.select().from(warehouses).orderBy(asc(warehouses.sort))]);
  const hot = settings.hotProducts.length
    ? await db.select({ id: products.id, sku: products.sku }).from(products).where(inArray(products.id, settings.hotProducts))
    : [];
  const skuById = new Map(hot.map((h) => [h.id, h.sku]));
  const changes = sqlite
    .prepare("SELECT id, methodId, adminEmail, before IS NULL before, after IS NULL after, createdAt FROM payment_method_changes ORDER BY id DESC LIMIT 20")
    .all()
    .map((r) => {
      const x = r as { id: number; methodId: string; adminEmail: string; before: number; after: number; createdAt: number };
      return { ...x, before: x.before ? null : 1, after: x.after ? null : 1, createdAt: new Date(x.createdAt) };
    });

  return (
    <>
      <PageHeader title="Settings" description="Changes show in the store immediately." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Announcement bar">
          <AnnouncementForm value={settings.announcement} />
        </Card>
        <Card title="Payment methods" className="xl:col-span-2">
          <PaymentMethodsForm methods={settings.paymentMethods} />
          {changes.length > 0 && (
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer text-slate-600">Change log (last {changes.length})</summary>
              <ul className="mt-2 grid gap-1 text-xs text-slate-600">
                {changes.map((c) => (
                  <li key={c.id}>
                    {dateTime(c.createdAt)} · {c.adminEmail || "unknown admin"} · {c.after == null ? "removed" : c.before == null ? "added" : "changed"}{" "}
                    <span className="font-mono">{c.methodId}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Card>
        <Card title="Carriers and tracking links">
          <CarriersForm carriers={settings.carriers} />
        </Card>
        <Card title="Checkout rules">
          <CheckoutRulesForm value={settings.checkout} />
        </Card>
        <Card title="Contacts">
          <ContactsForm contact={settings.contact} storeInbox={settings.storeInbox} />
        </Card>
        {whs.map((w) => (
          <Card key={w.code} title={`Warehouse ${w.code}`}>
            <WarehouseForm w={{ code: w.code, name: w.name, tagline: w.tagline, active: w.active, countries: w.countries, lowStockThreshold: w.lowStockThreshold }} />
          </Card>
        ))}
        <Card title="Home: factory hot products">
          <HotProductsForm skus={settings.hotProducts.map((id) => skuById.get(id)).filter((s): s is string => !!s)} />
        </Card>
        <Card title="Your password">
          <PasswordForm />
        </Card>
      </div>
    </>
  );
}
