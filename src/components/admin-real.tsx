"use client";

import { ProductImagesEditor } from "./product-images-editor";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, Stat } from "./dashboard";
import { Field, inputClass } from "./ui";
import { formatNpr } from "@/lib/money";
import { toCsv } from "@/lib/roles";
import type { PeriodId } from "@/lib/periods";
import { PeriodToggle } from "./period-toggle";
import { LiveBadge, useLivePoll } from "./live-refresh";

/**
 * Real admin panels (DB-configured mode). All data via /api/admin/*
 * (Clerk + ADMIN_EMAILS allowlist server-side). Demo pages render instead
 * when the database is not provisioned.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

export function useAdminResource(resource: string, pollMs = 0) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  async function load() {
    const res = await fetch(`/api/admin/${resource}`);
    const body = await res.json().catch(() => ({}));
    if (res.ok) setData(body.data);
    else setError(body.error ?? "Could not load. Sign in with an admin email.");
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource]);
  const lastUpdated = useLivePoll(load, pollMs || 86400000);
  return { data, error, load, setError, lastUpdated: pollMs ? lastUpdated : null };
}

export async function adminSend(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

/**
 * Product picker options from the live catalogue API (DB products when
 * configured, code fallback otherwise) — never a hardcoded list.
 */
export function useCatalogueProducts() {
  const [products, setProducts] = useState<any[]>([]);
  useEffect(() => {
    fetch("/api/products")
      .then((r) => r.json())
      .then((d) => setProducts(Array.isArray(d.products) ? d.products : []))
      .catch(() => setProducts([]));
  }, []);
  return products;
}

export function AdminShell({ title, error, children }: { title: string; error: string; children: React.ReactNode }) {
  return (
    <DashboardShell kind="admin" title={title} real>
      {error ? (
        <Card>
          <p className="font-bold text-lg">Admin access needed</p>
          <p className="text-charcoal/65 mt-2">{error}</p>
          <p className="text-charcoal/65 mt-2 text-sm">
            Sign in with an email listed in ADMIN_EMAILS, then reload.
          </p>
        </Card>
      ) : (
        children
      )}
    </DashboardShell>
  );
}

export function RealStatsPage() {
  const { data, error } = useAdminResource("stats");
  const { data: orders } = useAdminResource("customers");
  return (
    <AdminShell title="Admin Overview" error={error}>
      {!data ? (
        <Card><p className="text-charcoal/65">Loading…</p></Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Revenue (COD collected)" value={formatNpr(Number(data.revenue_paisa ?? 0))} />
            <Stat accent="green" label="Orders" value={String(data.orders ?? 0)}
              hint={`${data.pending ?? 0} pending · ${data.delivered ?? 0} delivered`} />
            <Stat accent="charcoal" label="Gross order value" value={formatNpr(Number(data.gross_paisa ?? 0))} />
            <Stat label="Active products" value={String(data.products ?? 0)}
              hint={`${data.open_tickets ?? 0} open tickets · ${data.pending_reviews ?? 0} reviews to moderate`} />
          </div>
          <Card title="Recent customers">
            {!orders || orders.length === 0 ? (
              <p className="text-charcoal/65">No orders yet — customers appear here after their first order.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {orders.slice(0, 10).map((c: any, i: number) => (
                  <li key={i} className="py-3 flex flex-wrap justify-between gap-2">
                    <span><strong>{c.name}</strong> · {c.phone}{c.email ? ` · ${c.email}` : ""}</span>
                    <span>{c.orders} order(s) · {formatNpr(Number(c.total_paisa))}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </AdminShell>
  );
}

export function RealProductsPage() {
  const { data, error, load, setError, lastUpdated } = useAdminResource("products", 7000);
  const [form, setForm] = useState({
    slug: "", name: "", weightGrams: "", priceNpr: "", compareAtNpr: "",
    stock: "", image: "", description: "",
  });
  const set = (k: string) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });
  async function create(e: FormEvent) {
    e.preventDefault();
    try {
      await adminSend("POST", "/api/admin/products", {
        slug: form.slug, name: form.name,
        weightGrams: Number(form.weightGrams),
        pricePaisa: Math.round(Number(form.priceNpr) * 100),
        compareAtPaisa: form.compareAtNpr ? Math.round(Number(form.compareAtNpr) * 100) : null,
        stock: form.stock === "" ? null : Number(form.stock),
        image: form.image, description: form.description,
      });
      setForm({ slug: "", name: "", weightGrams: "", priceNpr: "", compareAtNpr: "", stock: "", image: "", description: "" });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create product");
    }
  }
  async function patch(slug: string, body: unknown) {
    try {
      await adminSend("PATCH", `/api/admin/products/${encodeURIComponent(slug)}`, body);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }
  return (
    <AdminShell title="Products" error={data === null ? error : ""}>
      <div className="space-y-6">
        <LiveBadge lastUpdated={lastUpdated} />
        {error && data !== null && <p role="alert" className="text-primary-dark">{error}</p>}
        {Array.isArray(data) && data.some((p: any) => p.stock === null) && (
          <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-bold">Some products have no stock count.</p>
            <p className="mt-1">Orders are capped at 10 jars per line until counted.{" "}
              <a href="/admin/inventory" className="font-semibold underline">Open Inventory to set stock</a>.</p>
          </div>
        )}
        <Card title="Catalogue (database)">
          {!data ? <p className="text-charcoal/65">Loading…</p> : (
            <ul className="divide-y divide-line">
              {data.map((p: any) => (
                <li key={p.slug} className="py-4 flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{p.name} {p.weight_grams}g
                      {!p.is_active && <Badge tone="red">Archived</Badge>}</p>
                    <p className="text-sm text-charcoal/60">
                      {formatNpr(p.price_paisa)}
                      {p.compare_at_paisa ? ` · compare-at ${formatNpr(p.compare_at_paisa)}` : ""}
                      {" · stock: "}{p.stock === null ? "unknown (not tracked)" : p.stock}
                    </p>
                  </div>
                  <label className="text-xs font-semibold">Price (NPR)
                    <input type="number" min="0" defaultValue={p.price_paisa / 100}
                      className={`${inputClass} mt-1 w-28`}
                      onBlur={(e) => {
                        const v = Math.round(Number(e.target.value) * 100);
                        if (v !== p.price_paisa) patch(p.slug, { pricePaisa: v });
                      }} />
                  </label>
                  <label className="text-xs font-semibold">SKU
                    <input defaultValue={p.sku ?? ""} placeholder="Owner SKU"
                      className={`${inputClass} mt-1 w-28`}
                      onBlur={(e) => { if (e.target.value !== (p.sku ?? "")) patch(p.slug, { sku: e.target.value }); }} />
                  </label>
                  <label className="text-xs font-semibold">Stock (blank = unknown, change is logged)
                    <input type="number" min="0" defaultValue={p.stock ?? ""}
                      className={`${inputClass} mt-1 w-28`}
                      onBlur={(e) => {
                        const v = e.target.value === "" ? null : Number(e.target.value);
                        if (v !== p.stock) patch(p.slug, { stock: v });
                      }} />
                  </label>
                  <label className="text-xs font-semibold">Low-stock threshold
                    <input type="number" min="0" defaultValue={p.low_stock_threshold ?? 10}
                      className={`${inputClass} mt-1 w-28`}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isInteger(v) && v >= 0 && v !== (p.low_stock_threshold ?? 10))
                          patch(p.slug, { lowStockThreshold: v });
                      }} />
                  </label>
                  <div className="w-full rounded-2xl border border-charcoal/10 p-3">
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <input type="checkbox" className="h-5 w-5 accent-primary-dark"
                        checked={Boolean(p.allow_preorder)}
                        onChange={(e) => patch(p.slug, { allowPreorder: e.target.checked })} />
                      Allow pre-orders when out of stock (Cash on Delivery only, max 10 per order)
                    </label>
                    <label className="mt-2 block text-xs font-semibold">Expected dispatch date
                      <input type="date" className={`${inputClass} mt-1 w-44`}
                        defaultValue={p.preorder_dispatch_date ? String(p.preorder_dispatch_date).slice(0, 10) : ""}
                        onBlur={(e) => {
                          const v = e.target.value || null;
                          const current = p.preorder_dispatch_date ? String(p.preorder_dispatch_date).slice(0, 10) : null;
                          if (v !== current) patch(p.slug, { preorderDispatchDate: v });
                        }} />
                    </label>
                    {Boolean(p.allow_preorder) && !p.preorder_dispatch_date && (
                      <p role="alert" className="mt-2 text-xs font-semibold text-primary-dark">
                        Warning: pre-orders are on but no dispatch date is set — customers will see “Pre-order” with no date. Set a date you can honour.
                      </p>
                    )}
                    {Boolean(p.allow_preorder) && p.preorder_dispatch_date &&
                      String(p.preorder_dispatch_date).slice(0, 10) < new Date().toISOString().slice(0, 10) && (
                      <p role="alert" className="mt-2 text-xs font-semibold text-primary-dark">
                        Warning: the dispatch date is in the past — update it before taking more pre-orders.
                      </p>
                    )}
                    {Boolean(p.allow_preorder) && p.stock !== null && p.stock > 0 && (
                      <p className="mt-2 text-xs text-charcoal/60">
                        In stock right now, so the button stays “Add to Cart”. It morphs to “Pre-order” only when stock reaches 0.
                      </p>
                    )}
                    {Boolean(p.allow_preorder) && p.stock === null && (
                      <p role="alert" className="mt-2 text-xs font-semibold text-primary-dark">
                        Warning: stock is not counted, so pre-orders will not trigger — set a stock count (0 when sold out) for the Pre-order button to appear.
                      </p>
                    )}
                  </div>
                  <details className="w-full">
                    <summary className="cursor-pointer text-sm font-semibold text-primary-dark">Product images</summary>
                    <div className="mt-3">
                      <ProductImagesEditor
                        initial={Array.isArray(p.images) ? p.images : []}
                        onSave={async (images) => { await patch(p.slug, { images }); }} />
                    </div>
                  </details>
                  <details className="w-full">
                    <summary className="cursor-pointer text-sm font-semibold text-primary-dark">Food info (ingredients, allergens, licence…)</summary>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {([
                        ["ingredients","Ingredients",p.ingredients],
                        ["allergens","Allergens",p.allergens],
                        ["netWeight","Net weight",p.net_weight],
                        ["shelfLife","Shelf life",p.shelf_life],
                        ["storage","Storage instructions",p.storage_instructions],
                        ["foodLicence","Food licence no.",p.food_licence],
                      ] as const).map(([key,label,value]) => (
                        <label key={key} className="text-xs font-semibold">{label}
                          <input defaultValue={value ?? ""} placeholder="Owner-confirmed only — blank hides it on the storefront"
                            className={`${inputClass} mt-1`}
                            onBlur={(e) => { if (e.target.value !== (value ?? "")) patch(p.slug, { [key]: e.target.value }); }} />
                        </label>
                      ))}
                    </div>
                  </details>
                  {p.is_active ? (
                    <button className={btnGhost}
                      onClick={() => adminSend("DELETE", `/api/admin/products/${encodeURIComponent(p.slug)}`).then(load)}>
                      Archive
                    </button>
                  ) : (
                    <button className={btnGhost} onClick={() => patch(p.slug, { isActive: true })}>
                      Restore
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Add product">
          <form onSubmit={create} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Slug (url)" htmlFor="p-slug"><input id="p-slug" className={inputClass} value={form.slug} onChange={set("slug")} placeholder="pickloo-250g" /></Field>
            <Field label="Name" htmlFor="p-name"><input id="p-name" className={inputClass} value={form.name} onChange={set("name")} /></Field>
            <Field label="Weight (grams)" htmlFor="p-weight"><input id="p-weight" type="number" className={inputClass} value={form.weightGrams} onChange={set("weightGrams")} /></Field>
            <Field label="Price (NPR)" htmlFor="p-price"><input id="p-price" type="number" className={inputClass} value={form.priceNpr} onChange={set("priceNpr")} /></Field>
            <Field label="Compare-at price (NPR, optional)" htmlFor="p-compare"><input id="p-compare" type="number" className={inputClass} value={form.compareAtNpr} onChange={set("compareAtNpr")} /></Field>
            <Field label="Stock (blank = unknown)" htmlFor="p-stock"><input id="p-stock" type="number" className={inputClass} value={form.stock} onChange={set("stock")} /></Field>
            <Field label="Image URL (or /images/pickloo/... path)" htmlFor="p-image"><input id="p-image" className={inputClass} value={form.image} onChange={set("image")} /></Field>
            <Field label="Description" htmlFor="p-desc"><input id="p-desc" className={inputClass} value={form.description} onChange={set("description")} /></Field>
            <div><button className={btnPrimary} type="submit">Add product</button></div>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}

export function RealSimpleListPage({
  title, resource, render,
}: {
  title: string;
  resource: string;
  render: (data: any, reload: () => void) => React.ReactNode;
}) {
  const { data, error, load } = useAdminResource(resource);
  return (
    <AdminShell title={title} error={data === null ? error : ""}>
      <Card title={title}>
        {data === null ? <p className="text-charcoal/65">Loading…</p> : render(data, load)}
      </Card>
    </AdminShell>
  );
}

export function RealCategoriesPage() {
  const [form, setForm] = useState({ slug: "", name: "", description: "" });
  return (
    <RealSimpleListPage title="Categories" resource="categories" render={(data, load) => (
      <div className="space-y-5">
        <ul className="divide-y divide-line">
          {data.map((c: any) => (
            <li key={c.slug} className="py-3 flex flex-wrap items-center gap-3">
              <div className="flex-1"><p className="font-bold">{c.name} {!c.is_active && <Badge tone="red">Archived</Badge>}</p>
                <p className="text-sm text-charcoal/60">{c.slug} · {c.description}</p></div>
              {c.is_active && (
                <button className={btnGhost}
                  onClick={() => adminSend("DELETE", `/api/admin/categories/${encodeURIComponent(c.slug)}`).then(load)}>
                  Archive</button>
              )}
            </li>
          ))}
        </ul>
        <form className="grid gap-4 sm:grid-cols-3" noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            await adminSend("POST", "/api/admin/categories", form);
            setForm({ slug: "", name: "", description: "" });
            load();
          }}>
          <Field label="Slug" htmlFor="c-slug"><input id="c-slug" className={inputClass} value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })} /></Field>
          <Field label="Name" htmlFor="c-name"><input id="c-name" className={inputClass} value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Description" htmlFor="c-desc"><input id="c-desc" className={inputClass} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div><button className={btnPrimary} type="submit">Add category</button></div>
        </form>
      </div>
    )} />
  );
}

export function RealCouponsPage() {
  const catalogue = useCatalogueProducts();
  const [previewSlug, setPreviewSlug] = useState("");
  const [form, setForm] = useState({
    code: "", type: "percent", value: "", minNpr: "",
    usageLimit: "", perCustomerLimit: "", startsAt: "", expiresAt: "",
  });
  const set = (k: string) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });
  return (
    <RealSimpleListPage title="Coupons" resource="coupons" render={(data, load) => (
      <div className="space-y-5">
        <div className="max-w-md">
          <Field label="Preview discount on product (live catalogue)" htmlFor="cp-preview">
            <select id="cp-preview" className={inputClass} value={previewSlug}
              onChange={(e) => setPreviewSlug(e.target.value)}>
              <option value="">Select a product…</option>
              {catalogue.map((prod: any) => (
                <option key={prod.slug} value={prod.slug}>
                  {prod.name} {prod.weightGrams}g — {formatNpr(prod.pricePaisa)}
                </option>
              ))}
            </select>
          </Field>
          <p className="mt-1 text-xs text-charcoal/55">
            Preview only: coupons apply storewide; product scope is not stored.
          </p>
        </div>
        <ul className="divide-y divide-line">
          {data.map((c: any) => (
            <li key={c.code} className="py-3 flex flex-wrap items-center gap-3">
              <div className="flex-1"><p className="font-bold">{c.code} {!c.is_active && <Badge tone="red">Inactive</Badge>}</p>
                <p className="text-sm text-charcoal/60">
                  {c.type === "percent" ? `${c.value}% off` : `${formatNpr(c.value)} off`}
                  {c.min_subtotal_paisa ? ` · min ${formatNpr(c.min_subtotal_paisa)}` : ""}
                  {c.usage_limit ? ` · max ${c.usage_limit} uses` : ""}
                  {c.per_customer_limit ? ` · ${c.per_customer_limit}/customer` : ""}
                  {c.starts_at ? ` · from ${String(c.starts_at).slice(0, 10)}` : ""}
                  {c.expires_at ? ` · until ${String(c.expires_at).slice(0, 10)}` : ""}
                  {(() => {
                    const prod = catalogue.find((x: any) => x.slug === previewSlug);
                    if (!prod) return "";
                    const off = c.type === "percent"
                      ? Math.round((prod.pricePaisa * c.value) / 100)
                      : Math.min(c.value, prod.pricePaisa);
                    return ` · saves ${formatNpr(off)} on ${prod.name} ${prod.weightGrams}g`;
                  })()}
                </p></div>
              {c.is_active ? (
                <button className={btnGhost}
                  onClick={() => adminSend("DELETE", `/api/admin/coupons/${encodeURIComponent(c.code)}`).then(load)}>
                  Deactivate</button>
              ) : (
                <button className={btnGhost}
                  onClick={() => adminSend("PATCH", `/api/admin/coupons/${encodeURIComponent(c.code)}`, { isActive: true }).then(load)}>
                  Reactivate</button>
              )}
            </li>
          ))}
        </ul>
        <form className="grid gap-4 sm:grid-cols-3" noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            await adminSend("POST", "/api/admin/coupons", {
              code: form.code, type: form.type,
              value: form.type === "percent" ? Number(form.value)
                : Math.round(Number(form.value) * 100),
              minSubtotalPaisa: Math.round(Number(form.minNpr || 0) * 100),
              usageLimit: form.usageLimit === "" ? null : Number(form.usageLimit),
              perCustomerLimit: form.perCustomerLimit === "" ? null : Number(form.perCustomerLimit),
              startsAt: form.startsAt || null, expiresAt: form.expiresAt || null,
            });
            setForm({ code: "", type: "percent", value: "", minNpr: "",
              usageLimit: "", perCustomerLimit: "", startsAt: "", expiresAt: "" });
            load();
          }}>
          <Field label="Code" htmlFor="cp-code"><input id="cp-code" className={inputClass} value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></Field>
          <Field label="Type" htmlFor="cp-type">
            <select id="cp-type" className={inputClass} value={form.type} onChange={set("type")}>
              <option value="percent">Percent off</option>
              <option value="fixed">Rupees off</option>
            </select></Field>
          <Field label={form.type === "percent" ? "Percent off" : "Rupees off"} htmlFor="cp-value">
            <input id="cp-value" type="number" className={inputClass} value={form.value} onChange={set("value")} /></Field>
          <Field label="Minimum subtotal (NPR)" htmlFor="cp-min"><input id="cp-min" type="number" className={inputClass} value={form.minNpr} onChange={set("minNpr")} /></Field>
          <Field label="Total usage limit (blank = unlimited)" htmlFor="cp-usage"><input id="cp-usage" type="number" className={inputClass} value={form.usageLimit} onChange={set("usageLimit")} /></Field>
          <Field label="Per-customer limit (blank = unlimited)" htmlFor="cp-per"><input id="cp-per" type="number" className={inputClass} value={form.perCustomerLimit} onChange={set("perCustomerLimit")} /></Field>
          <Field label="Starts (optional)" htmlFor="cp-starts"><input id="cp-starts" type="date" className={inputClass} value={form.startsAt} onChange={set("startsAt")} /></Field>
          <Field label="Expires (optional)" htmlFor="cp-expires"><input id="cp-expires" type="date" className={inputClass} value={form.expiresAt} onChange={set("expiresAt")} /></Field>
          <div className="self-end"><button className={btnPrimary} type="submit">Add coupon</button></div>
        </form>
      </div>
    )} />
  );
}

export function RealDeliveryPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { data, error, load } = useAdminResource("delivery");
  const [areas, setAreas] = useState<string | null>(null);
  const [fee, setFee] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const inner = (
      <Card title="Delivery areas & fee">
        {!data ? <p className="text-charcoal/65">Loading…</p> : (
          <form className="space-y-4 max-w-2xl" noValidate
            onSubmit={async (e) => {
              e.preventDefault();
              await adminSend("PATCH", "/api/admin/delivery/1", {
                areas: areas ?? data.areas,
                feePaisa: (fee ?? (data.fee_paisa === null ? "" : String(data.fee_paisa / 100))) === ""
                  ? null
                  : Math.round(Number(fee ?? data.fee_paisa / 100) * 100),
                note: note ?? data.note,
              });
              setMsg("Saved. Per-district fees and served areas are managed in Delivery Zones.");
              load();
            }}>
            <Field label="Delivery areas" htmlFor="d-areas">
              <textarea id="d-areas" rows={3} className={inputClass}
                value={areas ?? data.areas} onChange={(e) => setAreas(e.target.value)}
                placeholder="e.g. Inaruwa, Biratnagar, Dharan…" /></Field>
            <Field label="Delivery fee (NPR, blank = confirmed by phone)" htmlFor="d-fee">
              <input id="d-fee" type="number" className={inputClass}
                value={fee ?? (data.fee_paisa === null ? "" : data.fee_paisa / 100)}
                onChange={(e) => setFee(e.target.value)} /></Field>
            <Field label="Customer note" htmlFor="d-note">
              <input id="d-note" className={inputClass}
                value={note ?? data.note} onChange={(e) => setNote(e.target.value)} /></Field>
            <div className="flex gap-3 items-center">
              <button className={btnPrimary} type="submit">Save</button>
              {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}
            </div>
          </form>
        )}
      </Card>
  );
  return embedded ? inner : (
    <AdminShell title="Delivery Settings" error={data === null ? error : ""}>
      {inner}
    </AdminShell>
  );
}

export function RealReviewsPage() {
  const catalogue = useCatalogueProducts();
  const [productSlug, setProductSlug] = useState("");
  const productName = (slug: string) => {
    const prod = catalogue.find((x: any) => x.slug === slug);
    return prod ? `${prod.name} ${prod.weightGrams}g` : slug;
  };
  return (
    <RealSimpleListPage title="Reviews Moderation" resource="reviews" render={(data, load) => {
      const visible = productSlug
        ? data.filter((r: any) => r.product_slug === productSlug)
        : data;
      return (
      <div className="space-y-4">
        <div className="max-w-md">
          <Field label="Filter by product (live catalogue)" htmlFor="rv-product">
            <select id="rv-product" className={inputClass} value={productSlug}
              onChange={(e) => setProductSlug(e.target.value)}>
              <option value="">All products</option>
              {catalogue.map((prod: any) => (
                <option key={prod.slug} value={prod.slug}>
                  {prod.name} {prod.weightGrams}g
                </option>
              ))}
            </select>
          </Field>
        </div>
        {visible.length === 0 ? <p className="text-charcoal/65">No reviews{productSlug ? " for this product" : " submitted yet"}.</p> : (
        <ul className="divide-y divide-line">
          {visible.map((r: any) => (
            <li key={r.id} className="py-4">
              <p className="font-bold">{r.title || "Review"} · {"★".repeat(r.rating)}
                {" "}<Badge tone={r.status === "approved" ? "green" : r.status === "rejected" ? "red" : "amber"}>{r.status}</Badge></p>
              <p className="text-sm text-charcoal/65">{r.customer_name} · {productName(r.product_slug)} · {new Date(r.created_at).toLocaleDateString("en-GB")}</p>
              <p className="text-sm mt-1">{r.body}</p>
              <div className="flex gap-2 mt-2">
                {r.status !== "approved" && (
                  <button className={btnPrimary}
                    onClick={() => adminSend("PATCH", `/api/admin/reviews/${r.id}`, { status: "approved" }).then(load)}>
                    Approve</button>
                )}
                {r.status !== "rejected" && (
                  <button className={btnGhost}
                    onClick={() => adminSend("PATCH", `/api/admin/reviews/${r.id}`, { status: "rejected" }).then(load)}>
                    Reject</button>
                )}
              </div>
            </li>
          ))}
        </ul>
        )}
      </div>
      );
    }} />
  );
}

export function RealInboxPage() {
  const contact = useAdminResource("contact");
  const newsletter = useAdminResource("newsletter");
  const tickets = useAdminResource("tickets");
  const [selectedId, setSelectedId] = useState("");
  const [thread, setThread] = useState<any>(null);
  const [reply, setReply] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function openThread(id: string) {
    setSelectedId(id);
    setThread(null);
    setMsg("");
    try {
      const res = await fetch(`/api/support-desk/tickets/${encodeURIComponent(id)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not load the ticket thread.");
      setThread(data.ticket);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not load the ticket thread.");
    }
  }
  async function sendReply() {
    if (!selectedId || reply.trim().length < 2) return;
    setBusy(true);
    try {
      await adminSend("POST",
        `/api/support-desk/tickets/${encodeURIComponent(selectedId)}/reply`,
        { body: reply.trim() });
      setReply("");
      setMsg("Reply sent — the customer is notified in-app.");
      await openThread(selectedId);
      tickets.load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not send the reply.");
    } finally { setBusy(false); }
  }
  return (
    <AdminShell title="Support Inbox" error={contact.data === null ? contact.error : ""}>
      <div className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-2 items-start">
        <Card title="Support tickets">
          {!tickets.data ? <p className="text-charcoal/65">Loading…</p>
            : tickets.data.length === 0 ? <p className="text-charcoal/65">No tickets yet.</p> : (
            <ul className="divide-y divide-line">
              {tickets.data.map((t: any) => (
                <li key={t.id} className="py-3 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => openThread(t.id)}
                    aria-pressed={selectedId === t.id}
                    className={`flex-1 min-w-0 text-left rounded-xl focus-visible:outline-2 focus-visible:outline-primary-dark ${selectedId === t.id ? "ring-2 ring-primary-dark px-2 py-1" : ""}`}>
                    <span className="block font-bold">{t.id} — {t.subject}</span>
                    <span className="block text-sm text-charcoal/60">{t.customer_name} · {t.email} · {t.category} · {t.priority} priority</span>
                  </button>
                  <select aria-label={`Status for ${t.id}`} className={`${inputClass} w-44`} value={t.status}
                    onChange={(e) => adminSend("PATCH", `/api/admin/tickets/${encodeURIComponent(t.id)}`,
                      { status: e.target.value }).then(tickets.load)}>
                    {["open", "assigned", "in_progress", "waiting_customer", "resolved", "closed"]
                      .map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={selectedId ? `${selectedId} — conversation` : "Conversation"}>
          {!selectedId ? (
            <p className="text-charcoal/65">Select a ticket to read the thread and reply.</p>
          ) : !thread ? (
            <p className="text-charcoal/65">{msg || "Loading thread…"}</p>
          ) : (
            <div>
              <p className="font-bold">{thread.subject}</p>
              <p className="text-sm text-charcoal/60">
                {thread.customerName} · {thread.email} · {thread.category}
                {thread.orderId ? ` · order ${thread.orderId}` : ""}
                {" · "}{String(thread.status).replace(/_/g, " ")}
              </p>
              <ul className="mt-4 space-y-3">
                {(thread.messages ?? []).map((m: any, i: number) => (
                  <li key={i} className="rounded-2xl border border-charcoal/10 p-3">
                    <p className="text-sm font-semibold">{m.author}
                      <span className="ml-2 font-normal text-charcoal/55">
                        {new Date(m.createdAt).toLocaleString("en-GB")}</span></p>
                    <p className="mt-1 text-sm whitespace-pre-wrap">{m.body}</p>
                  </li>
                ))}
              </ul>
              <label className="sr-only" htmlFor="admin-support-reply">Reply to customer</label>
              <textarea id="admin-support-reply" rows={3} className={`${inputClass} mt-4`}
                value={reply} placeholder="Reply to customer…"
                onChange={(e) => setReply(e.target.value)} />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button className={btnPrimary} disabled={busy || reply.trim().length < 2}
                  onClick={sendReply}>{busy ? "Sending…" : "Send reply"}</button>
                {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}
              </div>
            </div>
          )}
        </Card>
        </div>
        <Card title="Contact messages">
          {!contact.data ? <p className="text-charcoal/65">Loading…</p>
            : contact.data.length === 0 ? <p className="text-charcoal/65">No contact messages yet.</p> : (
            <ul className="divide-y divide-line">
              {contact.data.map((m: any) => (
                <li key={m.id} className="py-3">
                  <p className="font-bold">{m.subject}</p>
                  <p className="text-sm text-charcoal/60">{m.name} · {m.email}{m.phone ? ` · ${m.phone}` : ""} · {new Date(m.created_at).toLocaleString("en-GB")}</p>
                  <p className="text-sm mt-1 whitespace-pre-wrap">{m.message}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Newsletter subscribers">
          {!newsletter.data ? <p className="text-charcoal/65">Loading…</p>
            : newsletter.data.length === 0 ? <p className="text-charcoal/65">No subscribers yet.</p> : (
            <ul className="text-sm space-y-1">
              {newsletter.data.map((n: any) => (
                <li key={n.email}>{n.email} · {new Date(n.created_at).toLocaleDateString("en-GB")}</li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}

export function RealCustomersPage() {
  return (
    <RealSimpleListPage title="Customers" resource="customers" render={(data) => (
      data.length === 0 ? <p className="text-charcoal/65">No customers yet — they appear after ordering.</p> : (
        <ul className="divide-y divide-line text-sm">
          {data.map((c: any, i: number) => (
            <li key={i} className="py-3 flex flex-wrap justify-between gap-2">
              <span><strong>{c.name}</strong> · {c.phone}{c.email ? ` · ${c.email}` : ""}
                {c.clerk_user_id ? " · registered" : " · guest"}</span>
              <span>{c.orders} order(s) · {formatNpr(Number(c.total_paisa))}</span>
            </li>
          ))}
        </ul>
      )
    )} />
  );
}

export function RealAuditPage() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState<PeriodId>("30d");
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams({ period });
    if (actor.trim()) params.set("actor", actor.trim());
    if (action.trim()) params.set("action", action.trim());
    if (entity) params.set("entity", entity);
    if (search.trim()) params.set("search", search.trim());
    const res = await fetch(`/api/admin/audit?${params}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok) { setRows(data.data); setError(""); }
    else setError(data.error ?? "Could not load audit logs.");
  }, [period, actor, action, entity, search]);
  useEffect(() => { load(); }, [load]);

  function exportCsv() {
    const csv = toCsv(
      ["id", "created_at", "actor", "actor_role", "action", "entity", "entity_id", "detail", "before", "after"],
      (rows ?? []).map((a: any) => [
        a.id, new Date(a.created_at).toISOString(), a.actor, a.actor_role ?? "",
        a.action, a.entity ?? "", a.entity_id ?? "", a.detail,
        a.before_json ? JSON.stringify(a.before_json) : "",
        a.after_json ? JSON.stringify(a.after_json) : "",
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "pickloo-audit-logs.csv"; a.click();
    URL.revokeObjectURL(url);
  }
  const diffText = (value: any) =>
    value && typeof value === "object"
      ? Object.entries(value).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ")
      : "";
  return (
    <AdminShell title="Audit Logs" error={rows === null ? error : ""}>
      <Card title="Audit Logs">
        <div className="mb-4 space-y-3">
          <PeriodToggle value={period} onChange={setPeriod} label="Audit period" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Actor (email contains)" htmlFor="au-actor">
              <input id="au-actor" className={inputClass} value={actor}
                onChange={(e) => setActor(e.target.value)} placeholder="owner email" /></Field>
            <Field label="Action (contains)" htmlFor="au-action">
              <input id="au-action" className={inputClass} value={action}
                onChange={(e) => setAction(e.target.value)} placeholder="order.status" /></Field>
            <Field label="Entity" htmlFor="au-entity">
              <select id="au-entity" className={inputClass} value={entity}
                onChange={(e) => setEntity(e.target.value)}>
                <option value="">All entities</option>
                {["product", "coupon", "order", "settings", "review", "ticket"].map((e) => (
                  <option key={e} value={e}>{e}</option>))}
              </select></Field>
            <Field label="Search detail / ID" htmlFor="au-search">
              <input id="au-search" className={inputClass} value={search}
                onChange={(e) => setSearch(e.target.value)} placeholder="PKL-…, slug…" /></Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={btnGhost} onClick={load}>Refresh</button>
            <button className={btnGhost} onClick={exportCsv} disabled={!rows?.length}>
              Export CSV ({rows?.length ?? 0})</button>
          </div>
        </div>
        {rows === null ? <p className="text-charcoal/65">Loading…</p>
          : rows.length === 0 ? <p className="text-charcoal/65">No audit entries match these filters.</p> : (
          <ul className="divide-y divide-line text-sm">
            {rows.map((a: any) => (
              <li key={a.id} className="py-2.5">
                <div className="flex flex-wrap justify-between gap-2">
                  <span><strong>{a.action}</strong> {a.detail} · {a.actor}
                    {a.actor_role ? ` (${a.actor_role})` : ""}
                    {a.entity ? ` · ${a.entity} ${a.entity_id}` : ""}</span>
                  <span className="text-charcoal/55">{new Date(a.created_at).toLocaleString("en-GB")}</span>
                </div>
                {(a.before_json || a.after_json) && (
                  <p className="mt-1 text-xs text-charcoal/60">
                    {a.before_json && <>Before: {diffText(a.before_json)} </>}
                    {a.after_json && <>→ After: {diffText(a.after_json)}</>}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminShell>
  );
}

/** Admin areas not yet wired to the DB: honest panel instead of demo data. */
export function RealNotWiredPage({ title }: { title: string }) {
  return (
    <AdminShell title={title} error="">
      <Card title={title}>
        <p className="text-charcoal/65">
          This admin area has no database records to show yet, so nothing is
          displayed here rather than placeholder data.
        </p>
      </Card>
    </AdminShell>
  );
}
