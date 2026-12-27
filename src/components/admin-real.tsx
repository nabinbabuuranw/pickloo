"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, Stat } from "./dashboard";
import { Field, inputClass } from "./ui";
import { formatNpr } from "@/lib/money";

/**
 * Real admin panels (DB-configured mode). All data via /api/admin/*
 * (Clerk + ADMIN_EMAILS allowlist server-side). Demo pages render instead
 * when the database is not provisioned.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

function useAdminResource(resource: string) {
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
  return { data, error, load, setError };
}

async function adminSend(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

function Shell({ title, error, children }: { title: string; error: string; children: React.ReactNode }) {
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
    <Shell title="Admin Overview" error={error}>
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
    </Shell>
  );
}

export function RealProductsPage() {
  const { data, error, load, setError } = useAdminResource("products");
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
    <Shell title="Products" error={data === null ? error : ""}>
      <div className="space-y-6">
        {error && data !== null && <p role="alert" className="text-primary-dark">{error}</p>}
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
                  <label className="text-xs font-semibold">Stock (blank = unknown)
                    <input type="number" min="0" defaultValue={p.stock ?? ""}
                      className={`${inputClass} mt-1 w-28`}
                      onBlur={(e) => {
                        const v = e.target.value === "" ? null : Number(e.target.value);
                        if (v !== p.stock) patch(p.slug, { stock: v });
                      }} />
                  </label>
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
    </Shell>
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
    <Shell title={title} error={data === null ? error : ""}>
      <Card title={title}>
        {data === null ? <p className="text-charcoal/65">Loading…</p> : render(data, load)}
      </Card>
    </Shell>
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
  const [form, setForm] = useState({ code: "", value: "", minNpr: "" });
  return (
    <RealSimpleListPage title="Coupons" resource="coupons" render={(data, load) => (
      <div className="space-y-5">
        <ul className="divide-y divide-line">
          {data.map((c: any) => (
            <li key={c.code} className="py-3 flex flex-wrap items-center gap-3">
              <div className="flex-1"><p className="font-bold">{c.code} {!c.is_active && <Badge tone="red">Inactive</Badge>}</p>
                <p className="text-sm text-charcoal/60">
                  {c.type === "percent" ? `${c.value}% off` : `${formatNpr(c.value)} off`}
                  {c.min_subtotal_paisa ? ` · min ${formatNpr(c.min_subtotal_paisa)}` : ""}
                </p></div>
              {c.is_active && (
                <button className={btnGhost}
                  onClick={() => adminSend("DELETE", `/api/admin/coupons/${encodeURIComponent(c.code)}`).then(load)}>
                  Deactivate</button>
              )}
            </li>
          ))}
        </ul>
        <form className="grid gap-4 sm:grid-cols-3" noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            await adminSend("POST", "/api/admin/coupons", {
              code: form.code, type: "percent", value: Number(form.value),
              minSubtotalPaisa: Math.round(Number(form.minNpr || 0) * 100),
            });
            setForm({ code: "", value: "", minNpr: "" });
            load();
          }}>
          <Field label="Code" htmlFor="cp-code"><input id="cp-code" className={inputClass} value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></Field>
          <Field label="Percent off" htmlFor="cp-value"><input id="cp-value" type="number" className={inputClass} value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })} /></Field>
          <Field label="Minimum subtotal (NPR)" htmlFor="cp-min"><input id="cp-min" type="number" className={inputClass} value={form.minNpr}
            onChange={(e) => setForm({ ...form, minNpr: e.target.value })} /></Field>
          <div><button className={btnPrimary} type="submit">Add coupon</button></div>
        </form>
      </div>
    )} />
  );
}

export function RealDeliveryPage() {
  const { data, error, load } = useAdminResource("delivery");
  const [areas, setAreas] = useState<string | null>(null);
  const [fee, setFee] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  return (
    <Shell title="Delivery Settings" error={data === null ? error : ""}>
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
              setMsg("Saved. Checkout still confirms the delivery charge by phone until a fee is set here and wired into totals.");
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
    </Shell>
  );
}

export function RealReviewsPage() {
  return (
    <RealSimpleListPage title="Reviews Moderation" resource="reviews" render={(data, load) => (
      data.length === 0 ? <p className="text-charcoal/65">No reviews submitted yet.</p> : (
        <ul className="divide-y divide-line">
          {data.map((r: any) => (
            <li key={r.id} className="py-4">
              <p className="font-bold">{r.title || "Review"} · {"★".repeat(r.rating)}
                {" "}<Badge tone={r.status === "approved" ? "green" : r.status === "rejected" ? "red" : "amber"}>{r.status}</Badge></p>
              <p className="text-sm text-charcoal/65">{r.customer_name} · {r.product_slug} · {new Date(r.created_at).toLocaleDateString("en-GB")}</p>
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
      )
    )} />
  );
}

export function RealInboxPage() {
  const contact = useAdminResource("contact");
  const newsletter = useAdminResource("newsletter");
  const tickets = useAdminResource("tickets");
  return (
    <Shell title="Support Inbox" error={contact.data === null ? contact.error : ""}>
      <div className="space-y-6">
        <Card title="Support tickets">
          {!tickets.data ? <p className="text-charcoal/65">Loading…</p>
            : tickets.data.length === 0 ? <p className="text-charcoal/65">No tickets yet.</p> : (
            <ul className="divide-y divide-line">
              {tickets.data.map((t: any) => (
                <li key={t.id} className="py-3 flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold">{t.id} — {t.subject}</p>
                    <p className="text-sm text-charcoal/60">{t.customer_name} · {t.email} · {t.category}</p>
                  </div>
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
    </Shell>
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
  return (
    <RealSimpleListPage title="Audit Logs" resource="audit" render={(data) => (
      data.length === 0 ? <p className="text-charcoal/65">No admin actions recorded yet.</p> : (
        <ul className="divide-y divide-line text-sm">
          {data.map((a: any) => (
            <li key={a.id} className="py-2.5 flex flex-wrap justify-between gap-2">
              <span><strong>{a.action}</strong> {a.detail} · {a.actor}</span>
              <span className="text-charcoal/55">{new Date(a.created_at).toLocaleString("en-GB")}</span>
            </li>
          ))}
        </ul>
      )
    )} />
  );
}

/** Admin areas not yet wired to the DB: honest panel instead of demo data. */
export function RealNotWiredPage({ title }: { title: string }) {
  return (
    <Shell title={title} error="">
      <Card title={title}>
        <p className="text-charcoal/65">
          This admin area is not connected to the database yet, so no data is
          shown here rather than placeholder data. Core commerce (orders,
          products, categories, coupons, delivery, reviews, support inbox,
          customers, stats, audit logs) is live in the other sections.
        </p>
      </Card>
    </Shell>
  );
}
