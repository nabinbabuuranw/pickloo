"use client";

/**
 * Real DB-backed admin modules (2026-12-27): Offers & pins, Gallery,
 * Brands, Collections, Content CMS, Policy & about, Returns, Payments,
 * Refunds, Notifications, Settings, Shipping. All data via
 * /api/admin/* (server-side Clerk + ADMIN_EMAILS / super_admin gate,
 * audit-logged mutations). Honest empty states — nothing invented.
 */
import { useState, type FormEvent } from "react";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell } from "./dashboard";
import { FadeImage } from "./motion/fade-image";
import { Field, inputClass } from "./ui";
import { formatNpr } from "@/lib/money";
import {
  CMS_CONTENT_KEYS, POLICY_CONTENT_KEYS, REFUND_STATUSES, RETURN_STATUSES,
} from "@/lib/site-content";
import {
  AdminHealthReadinessCard, AdminShell, RealDeliveryPage, adminSend,
  useAdminResource,
} from "./admin-real";
import Link from "next/link";
import { RealDeliveryAreasPage } from "./admin-shipping-areas";
import { periodLabel, type PeriodId } from "@/lib/periods";
import { PeriodToggle } from "./period-toggle";
import { PaymentGatewaysCard } from "./admin-gateways";
import { NotificationRecipientsCard } from "./admin-recipients";
import { PanelSkeleton } from "@/components/delayed-skeleton";

/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */

export function AdminDbAbsentPage({ title }: { title: string }) {
  return (
    <DashboardShell kind="admin" title={title} real>
      <Card title="Database not connected">
        <p className="text-charcoal/65">
          {title} is stored in the database, which is not connected in this
          environment, so no data is shown rather than placeholder data.
        </p>
      </Card>
    </DashboardShell>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-charcoal/65">{children}</p>;
}
function Loading() {
  return <PanelSkeleton />;
}
function Msg({ msg }: { msg: string }) {
  return msg ? <p role="status" className="text-sm font-semibold text-primary-dark">{msg}</p> : null;
}
const checkClass = "h-5 w-5 accent-primary-dark";
function Check({ label, checked, onChange }: {
  label: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
      <input type="checkbox" className={checkClass} checked={checked}
        onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/* ---------------- Offers & pins ---------------- */

export function RealOffersPage({ title = "Offers & pins" }: { title?: string }) {
  const { data, error, load } = useAdminResource("offers");
  const products = useAdminResource("products");
  const blank = { id: null as number | null, title: "", body: "",
    productSlug: "", isPinned: false, isActive: true, sortOrder: "0" };
  const [form, setForm] = useState(blank);
  const [msg, setMsg] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { title: form.title, body: form.body,
      productSlug: form.productSlug, isPinned: form.isPinned,
      isActive: form.isActive, sortOrder: Number(form.sortOrder || 0) };
    try {
      if (form.id === null) await adminSend("POST", "/api/admin/offers", body);
      else await adminSend("PATCH", `/api/admin/offers/${form.id}`, body);
      setForm(blank);
      setMsg(form.isPinned && form.isActive
        ? "Saved. Pinned + active offers show on the homepage."
        : "Saved. Pin + activate an offer to show it on the homepage.");
      load();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Save failed"); }
  }
  const patch = (id: number, body: unknown) =>
    adminSend("PATCH", `/api/admin/offers/${id}`, body).then(load)
      .catch((e) => setMsg(e.message));
  return (
    <AdminShell title={title} error={data === null ? error : ""}>
      <div className="space-y-6">
        <Card title="Offers">
          {data === null ? <Loading /> : data.length === 0 ? (
            <Empty>No offers yet. Create the first one below — pinned, active
              offers appear on the homepage. Nothing is pre-filled.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {data.map((o: any) => (
                <li key={o.id} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{o.title}{" "}
                      {o.is_pinned && <Badge tone="green">Pinned</Badge>}{" "}
                      {!o.is_active && <Badge tone="red">Inactive</Badge>}</p>
                    {o.body && <p className="text-sm text-charcoal/65">{o.body}</p>}
                    <p className="text-xs text-charcoal/65">
                      {o.product_slug ? `Links to ${o.product_slug} · ` : ""}sort {o.sort_order}
                    </p>
                  </div>
                  <button className={btnGhost} onClick={() => patch(o.id, { isPinned: !o.is_pinned })}>
                    {o.is_pinned ? "Unpin" : "Pin"}</button>
                  <button className={btnGhost} onClick={() => setForm({
                    id: o.id, title: o.title, body: o.body,
                    productSlug: o.product_slug, isPinned: o.is_pinned,
                    isActive: o.is_active, sortOrder: String(o.sort_order) })}>
                    Edit</button>
                  {o.is_active ? (
                    <button className={btnGhost}
                      onClick={() => adminSend("DELETE", `/api/admin/offers/${o.id}`).then(load)}>
                      Deactivate</button>
                  ) : (
                    <button className={btnGhost} onClick={() => patch(o.id, { isActive: true })}>
                      Reactivate</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={form.id === null ? "New offer" : "Edit offer"}>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Title" htmlFor="o-title">
              <input id="o-title" className={inputClass} value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Linked product (optional)" htmlFor="o-product">
              <select id="o-product" className={inputClass} value={form.productSlug}
                onChange={(e) => setForm({ ...form, productSlug: e.target.value })}>
                <option value="">No product link</option>
                {(products.data ?? []).map((p: any) => (
                  <option key={p.slug} value={p.slug}>{p.name} {p.weight_grams} gm</option>
                ))}
              </select></Field>
            <Field label="Body" htmlFor="o-body">
              <textarea id="o-body" rows={3} className={inputClass} value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
            <Field label="Sort order" htmlFor="o-sort">
              <input id="o-sort" type="number" className={inputClass} value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
            <Check label="Pinned (homepage)" checked={form.isPinned}
              onChange={(v) => setForm({ ...form, isPinned: v })} />
            <Check label="Active" checked={form.isActive}
              onChange={(v) => setForm({ ...form, isActive: v })} />
            <div className="flex flex-wrap items-center gap-3">
              <button className={btnPrimary} type="submit">
                {form.id === null ? "Create offer" : "Save offer"}</button>
              {form.id !== null && (
                <button type="button" className={btnGhost} onClick={() => setForm(blank)}>
                  Cancel</button>)}
              <Msg msg={msg} />
            </div>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}

/* ---------------- Gallery ---------------- */

export function RealGalleryPage() {
  const { data, error, load } = useAdminResource("gallery");
  const blank = { id: null as number | null, url: "", caption: "",
    sortOrder: "0", isActive: true };
  const [form, setForm] = useState(blank);
  const [msg, setMsg] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { url: form.url, caption: form.caption,
      sortOrder: Number(form.sortOrder || 0), isActive: form.isActive };
    try {
      if (form.id === null) await adminSend("POST", "/api/admin/gallery", body);
      else await adminSend("PATCH", `/api/admin/gallery/${form.id}`, body);
      setForm(blank); setMsg("Saved."); load();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Save failed"); }
  }
  return (
    <AdminShell title="Gallery" error={data === null ? error : ""}>
      <div className="space-y-6">
        <Card title="Gallery images">
          <p className="mb-4 text-sm text-charcoal/65">
            Seeded with the existing owner photos. Image upload storage is not
            connected yet, so new images are added by site path or URL.
          </p>
          {data === null ? <Loading /> : data.length === 0 ? (
            <Empty>No gallery images yet.</Empty>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {data.map((g: any) => (
                <li key={g.id} className="rounded-2xl border border-line p-3">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-warm">
                    <FadeImage src={g.url} alt={g.caption || "Gallery image"} fill sizes="(max-width: 640px) 90vw, 400px" className="object-cover" />
                  </div>
                  <p className="mt-2 text-sm font-semibold">{g.caption || "(no caption)"}{" "}
                    {!g.is_active && <Badge tone="red">Inactive</Badge>}</p>
                  <p className="truncate text-xs text-charcoal/65">{g.url} · sort {g.sort_order}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button className={btnGhost} onClick={() => setForm({
                      id: g.id, url: g.url, caption: g.caption,
                      sortOrder: String(g.sort_order), isActive: g.is_active })}>
                      Edit</button>
                    {g.is_active ? (
                      <button className={btnGhost}
                        onClick={() => adminSend("DELETE", `/api/admin/gallery/${g.id}`).then(load)}>
                        Deactivate</button>
                    ) : (
                      <button className={btnGhost}
                        onClick={() => adminSend("PATCH", `/api/admin/gallery/${g.id}`,
                          { isActive: true }).then(load)}>
                        Reactivate</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={form.id === null ? "Add image (URL / path)" : "Edit image"}>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Image path or URL" htmlFor="g-url">
              <input id="g-url" className={inputClass} value={form.url}
                placeholder="/images/pickloo/… or https://…"
                onChange={(e) => setForm({ ...form, url: e.target.value })} /></Field>
            <Field label="Caption" htmlFor="g-caption">
              <input id="g-caption" className={inputClass} value={form.caption}
                onChange={(e) => setForm({ ...form, caption: e.target.value })} /></Field>
            <Field label="Sort order" htmlFor="g-sort">
              <input id="g-sort" type="number" className={inputClass} value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
            <Check label="Active" checked={form.isActive}
              onChange={(v) => setForm({ ...form, isActive: v })} />
            <div className="flex flex-wrap items-center gap-3">
              <button className={btnPrimary} type="submit">
                {form.id === null ? "Add image" : "Save image"}</button>
              {form.id !== null && (
                <button type="button" className={btnGhost} onClick={() => setForm(blank)}>
                  Cancel</button>)}
              <Msg msg={msg} />
            </div>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}

/* ---------------- Brands ---------------- */

export function RealBrandsPage() {
  const { data, error, load } = useAdminResource("brands");
  const blank = { slug: "", name: "", tagline: "", description: "",
    logoUrl: "", isActive: true, editing: false };
  const [form, setForm] = useState(blank);
  const [msg, setMsg] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const { editing, ...body } = form;
    try {
      if (!editing) await adminSend("POST", "/api/admin/brands", body);
      else await adminSend("PATCH", `/api/admin/brands/${encodeURIComponent(form.slug)}`, body);
      setForm(blank); setMsg("Saved."); load();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Save failed"); }
  }
  return (
    <AdminShell title="Brands" error={data === null ? error : ""}>
      <div className="space-y-6">
        <Card title="Brands">
          {data === null ? <Loading /> : data.length === 0 ? (
            <Empty>No brands yet.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {data.map((b: any) => (
                <li key={b.slug} className="flex flex-wrap items-center gap-4 py-4">
                  {b.logo_url && (
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-label-black">
                      <FadeImage src={b.logo_url} alt={`${b.name} logo`} fill sizes="56px" className="object-contain" />
                    </div>)}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{b.name}{" "}
                      {!b.is_active && <Badge tone="red">Inactive</Badge>}</p>
                    {b.tagline && <p className="text-sm text-charcoal/65">{b.tagline}</p>}
                    {b.description && <p className="text-sm text-charcoal/65">{b.description}</p>}
                    <p className="text-xs text-charcoal/65">/{b.slug}</p>
                  </div>
                  <button className={btnGhost} onClick={() => setForm({
                    slug: b.slug, name: b.name, tagline: b.tagline,
                    description: b.description, logoUrl: b.logo_url,
                    isActive: b.is_active, editing: true })}>Edit</button>
                  {b.is_active ? (
                    <button className={btnGhost}
                      onClick={() => adminSend("DELETE",
                        `/api/admin/brands/${encodeURIComponent(b.slug)}`).then(load)}>
                      Deactivate</button>
                  ) : (
                    <button className={btnGhost}
                      onClick={() => adminSend("PATCH",
                        `/api/admin/brands/${encodeURIComponent(b.slug)}`,
                        { isActive: true }).then(load)}>
                      Reactivate</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={form.editing ? `Edit brand — ${form.slug}` : "New brand"}>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Slug (url)" htmlFor="b-slug">
              <input id="b-slug" className={inputClass} value={form.slug}
                disabled={form.editing}
                onChange={(e) => setForm({ ...form, slug: e.target.value })} /></Field>
            <Field label="Name" htmlFor="b-name">
              <input id="b-name" className={inputClass} value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Tagline" htmlFor="b-tagline">
              <input id="b-tagline" className={inputClass} value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })} /></Field>
            <Field label="Logo path or URL" htmlFor="b-logo">
              <input id="b-logo" className={inputClass} value={form.logoUrl}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} /></Field>
            <Field label="Description" htmlFor="b-desc">
              <textarea id="b-desc" rows={3} className={inputClass} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Check label="Active" checked={form.isActive}
              onChange={(v) => setForm({ ...form, isActive: v })} />
            <div className="flex flex-wrap items-center gap-3">
              <button className={btnPrimary} type="submit">
                {form.editing ? "Save brand" : "Create brand"}</button>
              {form.editing && (
                <button type="button" className={btnGhost} onClick={() => setForm(blank)}>
                  Cancel</button>)}
              <Msg msg={msg} />
            </div>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}

/* ---------------- Collections ---------------- */

export function RealCollectionsPage() {
  const { data, error, load } = useAdminResource("collections");
  const products = useAdminResource("products");
  const blank = { slug: "", name: "", description: "", isActive: true,
    sortOrder: "0", productSlugs: [] as string[], editing: false };
  const [form, setForm] = useState(blank);
  const [msg, setMsg] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { slug: form.slug, name: form.name,
      description: form.description, isActive: form.isActive,
      sortOrder: Number(form.sortOrder || 0), productSlugs: form.productSlugs };
    try {
      if (!form.editing) await adminSend("POST", "/api/admin/collections", body);
      else await adminSend("PATCH",
        `/api/admin/collections/${encodeURIComponent(form.slug)}`, body);
      setForm(blank);
      setMsg("Saved. Active collections with products show on the homepage.");
      load();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Save failed"); }
  }
  const toggleProduct = (slug: string) =>
    setForm((f) => ({ ...f, productSlugs: f.productSlugs.includes(slug)
      ? f.productSlugs.filter((x) => x !== slug) : [...f.productSlugs, slug] }));
  return (
    <AdminShell title="Collections" error={data === null ? error : ""}>
      <div className="space-y-6">
        <Card title="Collections">
          {data === null ? <Loading /> : data.length === 0 ? (
            <Empty>No collections yet. Create one below and assign products —
              active collections with products appear on the homepage.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {data.map((c: any) => (
                <li key={c.slug} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{c.name}{" "}
                      {!c.is_active && <Badge tone="red">Inactive</Badge>}</p>
                    {c.description && <p className="text-sm text-charcoal/65">{c.description}</p>}
                    <p className="text-xs text-charcoal/65">
                      /{c.slug} · {(c.product_slugs ?? []).length} product(s)
                      {(c.product_slugs ?? []).length
                        ? `: ${c.product_slugs.join(", ")}` : ""}
                    </p>
                  </div>
                  <button className={btnGhost} onClick={() => setForm({
                    slug: c.slug, name: c.name, description: c.description,
                    isActive: c.is_active, sortOrder: String(c.sort_order),
                    productSlugs: c.product_slugs ?? [], editing: true })}>
                    Edit</button>
                  {c.is_active ? (
                    <button className={btnGhost}
                      onClick={() => adminSend("DELETE",
                        `/api/admin/collections/${encodeURIComponent(c.slug)}`).then(load)}>
                      Deactivate</button>
                  ) : (
                    <button className={btnGhost}
                      onClick={() => adminSend("PATCH",
                        `/api/admin/collections/${encodeURIComponent(c.slug)}`,
                        { isActive: true }).then(load)}>
                      Reactivate</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={form.editing ? `Edit collection — ${form.slug}` : "New collection"}>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Slug (url)" htmlFor="col-slug">
              <input id="col-slug" className={inputClass} value={form.slug}
                disabled={form.editing}
                onChange={(e) => setForm({ ...form, slug: e.target.value })} /></Field>
            <Field label="Name" htmlFor="col-name">
              <input id="col-name" className={inputClass} value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Description" htmlFor="col-desc">
              <textarea id="col-desc" rows={3} className={inputClass} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Field label="Sort order" htmlFor="col-sort">
              <input id="col-sort" type="number" className={inputClass} value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-semibold">
                Products in this collection ({form.productSlugs.length} selected)
              </legend>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {(products.data ?? []).map((p: any) => (
                  <label key={p.slug} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-primary-dark"
                      checked={form.productSlugs.includes(p.slug)}
                      onChange={() => toggleProduct(p.slug)} />
                    {p.name} {p.weight_grams} gm{!p.is_active ? " (archived)" : ""}
                  </label>
                ))}
              </div>
              {products.data === null && <Loading />}
            </fieldset>
            <Check label="Active" checked={form.isActive}
              onChange={(v) => setForm({ ...form, isActive: v })} />
            <div className="flex flex-wrap items-center gap-3">
              <button className={btnPrimary} type="submit">
                {form.editing ? "Save collection" : "Create collection"}</button>
              {form.editing && (
                <button type="button" className={btnGhost} onClick={() => setForm(blank)}>
                  Cancel</button>)}
              <Msg msg={msg} />
            </div>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}

/* ---------------- Content CMS / Policy & about ---------------- */

function ContentBlock({ row, hint, onSaved }: {
  row: any; hint: string; onSaved: () => void;
}) {
  const [title, setTitle] = useState(row.title ?? "");
  const [body, setBody] = useState(row.body ?? "");
  const [published, setPublished] = useState(Boolean(row.is_published));
  const [msg, setMsg] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      await adminSend("PATCH", `/api/admin/content/${encodeURIComponent(row.key)}`,
        { title, body, isPublished: published });
      setMsg(published && body.trim()
        ? "Published — the storefront now uses this text."
        : "Saved as draft — storefront keeps its current text.");
      onSaved();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Save failed"); }
  }
  return (
    <Card title={`${row.title || row.key} (${row.key})`}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <p className="text-sm text-charcoal/65">{hint}</p>
        <Field label="Title" htmlFor={`ct-${row.key}`}>
          <input id={`ct-${row.key}`} className={inputClass} value={title}
            onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Body (blank line = new paragraph)" htmlFor={`cb-${row.key}`}>
          <textarea id={`cb-${row.key}`} rows={8} className={inputClass} value={body}
            placeholder="Write the real text here. Empty or unpublished = storefront keeps its current verified copy."
            onChange={(e) => setBody(e.target.value)} /></Field>
        <Check label="Published on storefront" checked={published}
          onChange={setPublished} />
        <div className="flex flex-wrap items-center gap-3">
          <button className={btnPrimary} type="submit">Save</button>
          <Badge tone={row.is_published && row.body?.trim() ? "green" : "amber"}>
            {row.is_published && row.body?.trim() ? "Live" : "Draft / fallback"}
          </Badge>
          <Msg msg={msg} />
        </div>
      </form>
    </Card>
  );
}

const CONTENT_HINTS: Record<string, string> = {
  hero: "Replaces the homepage hero paragraph when published.",
  faq: "Shown at the top of the FAQ page when published.",
  contact: "Shown on the contact page when published.",
  footer: "Shown in the footer when published.",
  about: "Replaces the About page text when published.",
  policies: "Shown on policy pages (privacy, terms, returns, shipping) that have no published text of their own. Add a block keyed privacy / terms / returns / shipping below for a page-specific text.",
};

function ContentEditor({ title, keys }: { title: string; keys: readonly string[] }) {
  const { data, error, load } = useAdminResource("content");
  const [newKey, setNewKey] = useState("");
  const [msg, setMsg] = useState("");
  const rows = (data ?? []).filter((r: any) =>
    keys.includes(r.key) ||
    (title === "Policy & about" &&
      ["privacy", "terms", "returns", "shipping"].includes(r.key)));
  async function addBlock(e: FormEvent) {
    e.preventDefault();
    try {
      await adminSend("POST", "/api/admin/content",
        { key: newKey.trim().toLowerCase(), title: "", body: "", isPublished: false });
      setNewKey(""); setMsg("Block added below as a draft."); load();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Could not add block"); }
  }
  return (
    <AdminShell title={title} error={data === null ? error : ""}>
      <div className="space-y-6">
        {data === null ? <Card><Loading /></Card> : rows.length === 0 ? (
          <Card><Empty>No content blocks yet.</Empty></Card>
        ) : rows.map((r: any) => (
          <ContentBlock key={`${r.key}-${r.updated_at}`} row={r}
            hint={CONTENT_HINTS[r.key] ?? "Custom content block."} onSaved={load} />
        ))}
        <Card title="Add content block">
          <form onSubmit={addBlock} className="flex flex-wrap items-end gap-3" noValidate>
            <Field label="Key (e.g. privacy, terms, returns, shipping)" htmlFor="new-key">
              <input id="new-key" className={inputClass} value={newKey}
                onChange={(e) => setNewKey(e.target.value)} /></Field>
            <button className={btnPrimary} type="submit">Add block</button>
            <Msg msg={msg} />
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}

export function RealContentPage({ title = "Content" }: { title?: string }) {
  return <ContentEditor title={title} keys={CMS_CONTENT_KEYS} />;
}
export function RealPolicyPage() {
  return <ContentEditor title="Policy & about" keys={POLICY_CONTENT_KEYS} />;
}

/* ---------------- Returns ---------------- */

export function RealReturnsPage() {
  const { data, error, load } = useAdminResource("returns");
  const [form, setForm] = useState({ orderId: "", reason: "", note: "" });
  const [msg, setMsg] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await adminSend("POST", "/api/admin/returns", form);
      setForm({ orderId: "", reason: "", note: "" });
      setMsg("Return request recorded."); load();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Save failed"); }
  }
  return (
    <AdminShell title="Returns" error={data === null ? error : ""}>
      <div className="space-y-6">
        <Card title="Return requests">
          {data === null ? <Loading /> : data.length === 0 ? (
            <Empty>No return requests yet. Record one below against a real
              order ID when a customer asks.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {data.map((r: any) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">#{r.id} · {r.order_id}{" "}
                      <Badge tone={r.status === "completed" ? "green"
                        : r.status === "rejected" ? "red" : "amber"}>{r.status}</Badge></p>
                    <p className="text-sm text-charcoal/65">{r.reason}</p>
                    <p className="text-xs text-charcoal/65">
                      {r.customer_name} · {r.phone} · order {formatNpr(r.total_paisa)}
                      {" · "}{new Date(r.created_at).toLocaleDateString("en-GB")}
                      {r.note ? ` · ${r.note}` : ""}
                    </p>
                  </div>
                  <select aria-label={`Status for return ${r.id}`}
                    className={`${inputClass} w-44`} value={r.status}
                    onChange={(e) => adminSend("PATCH", `/api/admin/returns/${r.id}`,
                      { status: e.target.value }).then(load)
                      .catch((err) => setMsg(err.message))}>
                    {RETURN_STATUSES.map((s) => (
                      <option key={s} value={s}>{s.replace(/_/g, " ")}</option>))}
                  </select>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Record a return request">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Order ID" htmlFor="r-order">
              <input id="r-order" className={inputClass} value={form.orderId}
                placeholder="PKL-…"
                onChange={(e) => setForm({ ...form, orderId: e.target.value })} /></Field>
            <Field label="Reason (customer's words)" htmlFor="r-reason">
              <input id="r-reason" className={inputClass} value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
            <Field label="Internal note (optional)" htmlFor="r-note">
              <input id="r-note" className={inputClass} value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
            <div className="flex flex-wrap items-center gap-3 self-end">
              <button className={btnPrimary} type="submit">Record return</button>
              <Msg msg={msg} />
            </div>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}

/* ---------------- Payments ---------------- */

export function RealPaymentsPage() {
  const [period, setPeriod] = useState<PeriodId>("today");
  const { data, error } = useAdminResource(`payments?period=${period}`);
  const payments = data?.payments ?? [];
  const orders = data?.orders ?? [];
  const collected = orders.filter((o: any) => o.payment_status === "collected");
  const pending = orders.filter((o: any) =>
    o.payment_status === "pending" && o.status !== "cancelled");
  return (
    <AdminShell title="Payments" error={data === null ? error : ""}>
      {data === null ? <Card><Loading /></Card> : (
        <div className="space-y-6">
          <PaymentGatewaysCard />
          <PeriodToggle value={period} onChange={setPeriod} label="Payments period" />
          <Card title={`Summary — orders placed ${periodLabel(period).toLowerCase()} (Nepal time)`}>
            <p className="text-sm text-charcoal/70">
              Cash on Delivery is the current payment method.{" "}
              <strong>{collected.length}</strong> order(s) collected (
              {formatNpr(collected.reduce((s: number, o: any) => s + o.total_paisa, 0))}),{" "}
              <strong>{pending.length}</strong> awaiting collection (
              {formatNpr(pending.reduce((s: number, o: any) => s + o.total_paisa, 0))}).
            </p>
          </Card>
          <Card title={`Recorded payments — ${periodLabel(period).toLowerCase()}`}>
            {payments.length === 0 ? (
              <Empty>No payments recorded yet — COD collections recorded by
                staff/finance appear here.</Empty>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {payments.map((p: any) => (
                  <li key={p.id} className="flex flex-wrap justify-between gap-2 py-3">
                    <span><strong>{p.order_id}</strong> · {p.customer_name} ·{" "}
                      {p.method} · {p.status}
                      {p.reference ? ` · ref ${p.reference}` : ""}
                      {p.actor ? ` · by ${p.actor}` : ""}</span>
                    <span className="font-semibold">{formatNpr(p.amount_paisa)}{" "}
                      <span className="font-normal text-charcoal/65">
                        {new Date(p.created_at).toLocaleString("en-GB")}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Order payment status">
            {orders.length === 0 ? <Empty>No orders yet.</Empty> : (
              <ul className="divide-y divide-line text-sm">
                {orders.map((o: any) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span><strong>{o.id}</strong> · {o.customer_name} · {o.phone}</span>
                    <span className="flex items-center gap-2">
                      {formatNpr(o.total_paisa)}
                      <Badge tone={o.payment_status === "collected" ? "green"
                        : o.payment_status === "refunded" ? "red" : "amber"}>
                        {o.payment_method} · {o.payment_status}</Badge>
                    </span>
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

/* ---------------- Refunds ---------------- */

export function RealRefundsPage() {
  const { data, error, load } = useAdminResource("refunds");
  // Restock defaults OFF: a refund alone must never add jars back to
  // stock. Only tick it when the jars physically came back sellable.
  const blank = { orderId: "", amountNpr: "", reason: "", gateway: "cod",
    providerReference: "", isManual: true, restockItems: false };
  const [form, setForm] = useState(blank);
  const [msg, setMsg] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const result = await adminSend("POST", "/api/admin/refunds", {
        orderId: form.orderId,
        amountPaisa: Math.round(Number(form.amountNpr) * 100),
        reason: form.reason, gateway: form.gateway,
        providerReference: form.providerReference, isManual: form.isManual,
        restockItems: form.restockItems,
      });
      const recorded = result?.data ?? result?.refund ?? {};
      const restockConfirmed = recorded.restock_items === true
        || recorded.restockItems === true
        || Boolean(recorded.restocked_at);
      setForm(blank);
      setMsg(!form.restockItems
        ? "Refund recorded (capped at the order total) and customer notified in-app. Stock was not changed."
        : restockConfirmed
          ? "Refund recorded and returned items restocked. Customer notified in-app."
          : "Refund recorded, but the server did not confirm a restock — check Inventory and add the returned jars there if they came back sellable.");
      load();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Save failed"); }
  }
  return (
    <AdminShell title="Refunds" error={data === null ? error : ""}>
      <div className="space-y-6">
        <Card title="Refunds">
          {data === null ? <Loading /> : data.length === 0 ? (
            <Empty>No refunds recorded yet.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {data.map((r: any) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{r.order_id} · {formatNpr(r.amount_paisa)}{" "}
                      <Badge tone={r.status === "processed" ? "green"
                        : r.status === "cancelled" ? "red" : "amber"}>{r.status}</Badge></p>
                    <p className="text-sm text-charcoal/65">{r.reason}</p>
                    <p className="text-xs text-charcoal/65">
                      {r.gateway ?? "cod"}{r.is_manual ? " · manual refund" : ""}{r.provider_reference ? ` · ref ${r.provider_reference}` : ""}{(r.restock_items || r.restocked_at) ? " · items restocked" : ""} · {r.customer_name} · order total {formatNpr(r.order_total_paisa)}
                      {r.actor ? ` · by ${r.actor}` : ""} ·{" "}
                      {new Date(r.created_at).toLocaleString("en-GB")}
                    </p>
                  </div>
                  <select aria-label={`Status for refund ${r.id}`}
                    className={`${inputClass} w-40`} value={r.status}
                    onChange={(e) => adminSend("PATCH", `/api/admin/refunds/${r.id}`,
                      { status: e.target.value }).then(load)
                      .catch((err) => setMsg(err.message))}>
                    {REFUND_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>))}
                  </select>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Record a refund">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3" noValidate>
            <Field label="Order ID" htmlFor="rf-order">
              <input id="rf-order" className={inputClass} value={form.orderId}
                placeholder="PKL-…"
                onChange={(e) => setForm({ ...form, orderId: e.target.value })} /></Field>
            <Field label="Amount (NPR)" htmlFor="rf-amount">
              <input id="rf-amount" type="number" min="1" className={inputClass}
                value={form.amountNpr}
                onChange={(e) => setForm({ ...form, amountNpr: e.target.value })} /></Field>
            <Field label="Reason" htmlFor="rf-reason">
              <input id="rf-reason" className={inputClass} value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
            <Field label="Gateway" htmlFor="rf-gateway">
              <select id="rf-gateway" className={inputClass} value={form.gateway}
                onChange={(e) => setForm({ ...form, gateway: e.target.value })}>
                <option value="cod">Cash on Delivery</option>
                <option value="esewa">eSewa</option>
                <option value="khalti">Khalti</option>
                <option value="fonepay">Fonepay</option>
              </select></Field>
            <Field label="Provider refund reference" htmlFor="rf-ref">
              <input id="rf-ref" className={inputClass} value={form.providerReference}
                placeholder="Required unless manual"
                onChange={(e) => setForm({ ...form, providerReference: e.target.value })} /></Field>
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium self-end">
              <input type="checkbox" checked={form.isManual} className="h-5 w-5 shrink-0 accent-primary-dark"
                onChange={(e) => setForm({ ...form, isManual: e.target.checked })} />
              Manual refund (no gateway refund API)
            </label>
            <div className="sm:col-span-3">
              <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
                <input type="checkbox" checked={form.restockItems}
                  className="h-5 w-5 shrink-0 accent-primary-dark"
                  onChange={(e) => setForm({ ...form, restockItems: e.target.checked })} />
                Restock returned items to inventory
              </label>
              <p className="mt-1 text-xs text-charcoal/65">
                Off by default. Tick only if the jars physically came back in
                sellable condition — a refund by itself never adds stock.
                The result message confirms whether the server restocked.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
              <button className={`${btnPrimary} w-full sm:w-auto`} type="submit">Record refund</button>
              <Link href="/admin/audit-logs?action=refund&period=all"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-dark underline">
                Refund history / audit log
              </Link>
              <Link href="/admin/inventory"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-dark underline">
                Inventory
              </Link>
              <Msg msg={msg} />
            </div>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}

/* ---------------- Notifications ---------------- */

export function RealNotificationsPage() {
  const { data, error, load } = useAdminResource("notifications");
  const unread = (data ?? []).filter((n: any) => !n.is_read).length;
  return (
    <AdminShell title="Notifications" error={data === null ? error : ""}>
      <Card title={`Admin notifications${data ? ` (${unread} unread)` : ""}`}>
        {data === null ? <Loading /> : data.length === 0 ? (
          <Empty>No notifications yet — new orders and support tickets
            addressed to your admin email appear here.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((n: any) => (
              <li key={n.id} className="flex flex-wrap items-center gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <p className={n.is_read ? "font-semibold text-charcoal/70" : "font-bold"}>
                    {n.title} {!n.is_read && <Badge tone="amber">Unread</Badge>}</p>
                  {n.body && <p className="text-sm text-charcoal/65">{n.body}</p>}
                  <p className="text-xs text-charcoal/65">
                    {new Date(n.created_at).toLocaleString("en-GB")}</p>
                </div>
                {!n.is_read && (
                  <button className={btnGhost}
                    onClick={() => adminSend("PATCH", `/api/admin/notifications/${n.id}`,
                      { isRead: true }).then(load)}>
                    Mark read</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminShell>
  );
}

/* ---------------- Settings ---------------- */

export function RealSettingsPage() {
  const { data, error, load } = useAdminResource("settings");
  const [form, setForm] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const value = form ?? (data ? {
    storeName: data.store_name, email: data.email, phone: data.phone,
    address: data.address, codEnabled: data.cod_enabled,
    onlinePaymentsNote: data.online_payments_note,
  } : null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await adminSend("PATCH", "/api/admin/settings/1", value);
      setForm(null);
      setMsg("Saved. Footer/contact details use these values.");
      load();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Save failed"); }
  }
  const set = (k: string, v: unknown) => setForm({ ...value, [k]: v });
  return (
    <AdminShell title="Settings" error={data === null ? error : ""}>
      <div className="space-y-6">
      <AdminHealthReadinessCard />
      <NotificationRecipientsCard />
      <Card title="Store settings">
        {!value ? <Loading /> : (
          <form onSubmit={submit} className="grid max-w-2xl gap-4 sm:grid-cols-2" noValidate>
            <Field label="Store name" htmlFor="s-name">
              <input id="s-name" className={inputClass} value={value.storeName}
                onChange={(e) => set("storeName", e.target.value)} /></Field>
            <Field label="Email" htmlFor="s-email">
              <input id="s-email" type="email" className={inputClass} value={value.email}
                onChange={(e) => set("email", e.target.value)} /></Field>
            <Field label="Phone" htmlFor="s-phone">
              <input id="s-phone" className={inputClass} value={value.phone}
                onChange={(e) => set("phone", e.target.value)} /></Field>
            <Field label="Address" htmlFor="s-address">
              <input id="s-address" className={inputClass} value={value.address}
                onChange={(e) => set("address", e.target.value)} /></Field>
            <Field label="Online payments note (blank = none claimed)" htmlFor="s-online">
              <input id="s-online" className={inputClass} value={value.onlinePaymentsNote}
                placeholder="e.g. eSewa coming soon — only if true"
                onChange={(e) => set("onlinePaymentsNote", e.target.value)} /></Field>
            <Check label="Cash on Delivery enabled" checked={value.codEnabled}
              onChange={(v) => set("codEnabled", v)} />
            <div className="flex flex-wrap items-center gap-3">
              <button className={btnPrimary} type="submit">Save settings</button>
              <Msg msg={msg} />
            </div>
          </form>
        )}
      </Card>
      </div>
    </AdminShell>
  );
}

/* -------- Shipping (per-location areas + delivery settings) -------- */

export function RealShippingPage() {
  return (
    <AdminShell title="Shipping" error="">
      <div className="space-y-6">
        <RealDeliveryAreasPage />
        <RealDeliveryPage embedded />
      </div>
    </AdminShell>
  );
}
