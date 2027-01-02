"use client";

import { ProductImagesEditor } from "./product-images-editor";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, Stat } from "./dashboard";
import { Field, inputClass } from "./ui";
import { formatNpr } from "@/lib/money";
import { toCsv } from "@/lib/roles";
import type { PeriodId } from "@/lib/periods";
import { PeriodToggle } from "./period-toggle";
import { LiveBadge, useLivePoll } from "./live-refresh";
import { PanelSkeleton } from "@/components/delayed-skeleton";
import { publishGateError } from "@/lib/publish-gate";
import {
  deriveProductSlug, newProductMessage, productSlugError,
} from "@/lib/product-form";
import type { ProductImage } from "@/lib/image-upload";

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
  if (!res.ok) { const e:any=new Error(data.error ?? "Request failed"); e.state=data.state; e.detail=data.detail; throw e; }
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

/**
 * Accessible confirmation dialog for consequential admin actions
 * (archive / restore / price change). Native <dialog> so focus is
 * trapped and Esc cancels; the safe choice is autofocused and the
 * destructive/confirm button is never the default. Full-width sheet
 * on phones, centred card on larger screens.
 */
export function AdminConfirmDialog({
  open, title, body, confirmLabel, cancelLabel = "Cancel", busy = false,
  onConfirm, onCancel,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open ]);
  return (
    <dialog ref={ref} aria-labelledby="admin-confirm-title"
      onClose={onCancel}
      onClick={(e) => { if (e.target === ref.current && !busy) onCancel(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[1.75rem] border border-line bg-white p-6 text-charcoal shadow-dialog backdrop:bg-charcoal-deep/50">
      {open && (
        <>
          <h3 id="admin-confirm-title" className="text-lg font-extrabold">{title}</h3>
          <div className="mt-2 text-sm leading-relaxed text-charcoal/70">{body}</div>
          <div className="mt-6 grid gap-2 sm:flex sm:flex-wrap">
            <button type="button" autoFocus disabled={busy} onClick={onCancel}
              className={`${btnPrimary} w-full sm:w-auto`}>
              {cancelLabel}
            </button>
            <button type="button" disabled={busy} onClick={onConfirm}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-primary-dark px-5 py-2.5 text-sm font-semibold text-primary-dark transition-colors hover:bg-primary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-primary-dark disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
              {busy ? "Working…" : confirmLabel}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

/**
 * Health + launch-readiness surfacing for admin surfaces. Reads the
 * admin-only detail from /api/health and /api/admin/readiness and
 * links to the full checklist and the audit/history view. Anything
 * the APIs do not return is shown as unknown, never assumed healthy.
 */
export function AdminHealthReadinessCard() {
  const [health, setHealth] = useState<any>(null);
  const [readiness, setReadiness] = useState<any>(null);
  const [healthError, setHealthError] = useState("");
  const [readinessError, setReadinessError] = useState("");
  const load = useCallback(() => {
    fetch("/api/health")
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error("Health check failed.");
        setHealth(body); setHealthError("");
      })
      .catch((e) => setHealthError(e instanceof Error ? e.message : "Health check failed."));
    fetch("/api/admin/readiness")
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error ?? "Readiness unavailable.");
        setReadiness(body); setReadinessError("");
      })
      .catch((e) => setReadinessError(e instanceof Error ? e.message : "Readiness unavailable."));
  }, []);
  useEffect(load, [load]);

  const detailKnown = health && "dbConfigured" in health;
  const openItems: any[] = (readiness?.items ?? []).filter((i: any) => i.done !== true);
  const badge = (ok: boolean | null, okLabel: string, badLabel: string) => (
    <Badge tone={ok === null ? "amber" : ok ? "green" : "red"}>
      {ok === null ? "Unknown" : ok ? okLabel : badLabel}
    </Badge>
  );
  return (
    <Card title="Store health & launch readiness">
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <p className="text-sm font-bold">Health</p>
          {healthError ? (
            <p role="alert" className="mt-2 text-sm text-primary-dark">{healthError}</p>
          ) : !health ? (
            <p className="mt-2 text-sm text-charcoal/65">Checking…</p>
          ) : !detailKnown ? (
            <p className="mt-2 text-sm text-charcoal/65">
              Overall: {health.ok ? "OK" : "degraded"}. Detail needs an admin
              sign-in — sign in with an ADMIN_EMAILS account to see database,
              catalogue and notification status.
            </p>
          ) : (
            <ul className="mt-2 space-y-2 text-sm">
              <li className="flex flex-wrap items-center gap-2">
                Database{" "}
                {badge(!health.dbConfigured ? null : health.dbState === "ok" ? true : health.dbState === "warming" ? null : false,
                  "Connected", "Down")}
                <span className="text-charcoal/65">
                  {!health.dbConfigured ? "not configured (demo mode)"
                    : health.dbState === "warming" ? "waking up — not a fault"
                    : health.dbState}
                </span>
              </li>
              <li className="flex flex-wrap items-center gap-2">
                Catalogue{" "}
                {badge(!health.catalogueDegraded, "Live", "Degraded")}
                <span className="text-charcoal/65">
                  {health.catalogueDegraded
                    ? health.catalogueStale
                      ? "serving last-good copy while the database recovers"
                      : "serving the code fallback — admin edits are not live"
                    : "serving database products"}
                </span>
              </li>
              <li className="flex flex-wrap items-center gap-2">
                Sign-in (Clerk) {badge(Boolean(health.clerkConfigured), "Configured", "Not configured")}
                Owner email {badge(Boolean(health.ownerEmailConfigured), "Configured", "Not configured")}
              </li>
              <li className="text-charcoal/70">
                Online gateways:{" "}
                {health.paymentGateways?.length
                  ? health.paymentGateways.join(", ")
                  : "none configured — Cash on Delivery only"}
                {" · "}Notifications:{" "}
                {["email", "telegram", "whatsapp"]
                  .map((ch) => `${ch} ${health.notificationChannels?.[ch] ? "on" : "off"}`)
                  .join(", ")}
              </li>
              {health.blockers?.length > 0 && (
                <li role="alert" className="font-semibold text-primary-dark">
                  Blockers: {health.blockers.join(", ")}
                </li>
              )}
            </ul>
          )}
        </div>
        <div>
          <p className="text-sm font-bold">Launch readiness</p>
          {readinessError ? (
            <p role="alert" className="mt-2 text-sm text-primary-dark">{readinessError}</p>
          ) : !readiness ? (
            <p className="mt-2 text-sm text-charcoal/65">Checking…</p>
          ) : (
            <>
              <p className="mt-2 text-sm text-charcoal/70">
                {readiness.counts.done}/{readiness.counts.total} done ·{" "}
                {readiness.counts.notDone} not done ·{" "}
                {readiness.counts.ownerConfirm} owner to confirm
              </p>
              {openItems.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-charcoal/70">
                  {openItems.slice(0, 5).map((i: any) => (
                    <li key={i.label}>{i.label}{i.done === null ? " (owner to confirm)" : ""}</li>
                  ))}
                  {openItems.length > 5 && <li>+{openItems.length - 5} more on the checklist</li>}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/admin/launch-readiness" className={btnGhost}>Launch readiness checklist</Link>
        <Link href="/admin/audit-logs" className={btnGhost}>History / audit log</Link>
        <button type="button" className={btnGhost} onClick={load}>Refresh health</button>
      </div>
    </Card>
  );
}

export function RealStatsPage() {
  const { data, error } = useAdminResource("stats");
  const { data: orders } = useAdminResource("customers");
  return (
    <AdminShell title="Admin Overview" error={error}>
      {!data ? (
        <Card><PanelSkeleton /></Card>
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
          <AdminHealthReadinessCard />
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

const BLANK_PRODUCT_FORM = {
  slug: "", name: "", weightGrams: "", priceNpr: "", compareAtNpr: "",
  stock: "", lowStockThreshold: "", categorySlug: "chicken-pickle",
  description: "", sku: "",
  ingredients: "", allergens: "", netWeight: "", shelfLife: "",
  storage: "", foodLicence: "",
  // Draft by default: publishing is an explicit toggle (and the
  // server publish gate still has the final say).
  isActive: false,
};

export function RealProductsPage() {
  const { data, error, load, setError, lastUpdated } = useAdminResource("products", 7000);
  const { data: categoryData } = useAdminResource("categories");
  const [form, setForm] = useState(BLANK_PRODUCT_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [newImages, setNewImages] = useState<ProductImage[]>([]);
  const [formKey, setFormKey] = useState(0);
  const [creating, setCreating] = useState(false);
  const [highlightSlug, setHighlightSlug] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<"all" | "active" | "draft" | "archived">("all");
  const [msg, setMsg] = useState("");
  // Controlled price drafts: polling never overwrites a half-typed
  // price, and nothing saves until the confirm dialog is accepted.
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<null | {
    kind: "archive" | "restore" | "price";
    slug: string;
    name: string;
    pricePaisa?: number;
    previousPricePaisa?: number;
    archived?: boolean;
  }>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const set = (k: string) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });
  // Slug auto-derives from name + weight until the admin edits it.
  const setName = (value: string) => setForm({
    ...form, name: value,
    slug: slugTouched ? form.slug : deriveProductSlug(value, form.weightGrams),
  });
  const setWeight = (value: string) => setForm({
    ...form, weightGrams: value,
    slug: slugTouched ? form.slug : deriveProductSlug(form.name, value),
  });
  const existingSlugs = (Array.isArray(data) ? data : [])
    .map((p: any) => String(p.slug));
  const slugError = form.slug || slugTouched
    ? productSlugError(form.slug, existingSlugs) : "";
  const gateError = publishGateError({
    stock: form.stock === "" ? null : Number(form.stock),
    ingredients: form.ingredients, allergens: form.allergens,
    netWeight: form.netWeight, shelfLife: form.shelfLife,
    storage: form.storage, foodLicence: form.foodLicence,
  });
  const categories = Array.isArray(categoryData) && categoryData.length
    ? categoryData
    : [{ slug: "chicken-pickle", name: "Pickloo Family", is_active: true }];
  // After a successful add, scroll the new row into view and highlight
  // it so the admin can see exactly what was created.
  const scrolledSlugRef = useRef("");
  useEffect(() => {
    if (!highlightSlug || !Array.isArray(data)) return;
    if (scrolledSlugRef.current !== highlightSlug) {
      const el = document.getElementById(`product-row-${highlightSlug}`);
      if (!el) return;
      scrolledSlugRef.current = highlightSlug;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus({ preventScroll: true });
    }
    const timer = setTimeout(() => {
      scrolledSlugRef.current = "";
      setHighlightSlug("");
    }, 6000);
    return () => clearTimeout(timer);
  }, [highlightSlug, data]);
  async function create(e: FormEvent) {
    e.preventDefault();
    const slugProblem = productSlugError(form.slug, existingSlugs);
    if (slugProblem) { setError(slugProblem); return; }
    if (form.name.trim().length < 2) {
      setError("Product name is required (at least 2 characters)."); return;
    }
    if (!Number.isInteger(Number(form.weightGrams)) || Number(form.weightGrams) < 1) {
      setError("Weight must be a whole number of grams (1 or more)."); return;
    }
    if (!(Number(form.priceNpr) > 0)) {
      setError("Price must be more than Rs. 0."); return;
    }
    if (form.stock !== "" && (!Number.isInteger(Number(form.stock))
      || Number(form.stock) < 0)) {
      setError("Stock must be a whole number (0 or more), or blank if unknown.");
      return;
    }
    if (form.isActive && gateError) { setError(gateError); return; }
    setCreating(true);
    try {
      const created = await adminSend("POST", "/api/admin/products", {
        slug: form.slug.trim(), name: form.name.trim(),
        weightGrams: Number(form.weightGrams),
        pricePaisa: Math.round(Number(form.priceNpr) * 100),
        compareAtPaisa: form.compareAtNpr ? Math.round(Number(form.compareAtNpr) * 100) : null,
        stock: form.stock === "" ? null : Number(form.stock),
        ...(form.lowStockThreshold === "" ? {}
          : { lowStockThreshold: Number(form.lowStockThreshold) }),
        categorySlug: form.categorySlug,
        description: form.description, sku: form.sku,
        ingredients: form.ingredients, allergens: form.allergens,
        netWeight: form.netWeight, shelfLife: form.shelfLife,
        storage: form.storage, foodLicence: form.foodLicence,
        images: newImages,
        isActive: form.isActive,
      });
      const row = created?.data ?? {};
      const createdSlug = String(row.slug ?? form.slug.trim());
      const createdActive = Boolean(row.is_active ?? form.isActive);
      setForm(BLANK_PRODUCT_FORM);
      setSlugTouched(false);
      setNewImages([]);
      setFormKey((k) => k + 1);
      setSearch("");
      setStatusFilter("all");
      setError("");
      setMsg(newProductMessage({
        name: String(row.name ?? form.name.trim()),
        weightGrams: Number(row.weight_grams ?? form.weightGrams),
        isActive: createdActive,
      }));
      await load();
      setHighlightSlug(createdSlug);
    } catch (err) {
      setMsg("");
      setError(err instanceof Error ? err.message : "Could not create product");
    } finally {
      setCreating(false);
    }
  }
  async function patch(slug: string, body: unknown): Promise<boolean> {
    try {
      await adminSend("PATCH", `/api/admin/products/${encodeURIComponent(slug)}`, body);
      setError("");
      load();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
      return false;
    }
  }
  function requestPriceChange(p: any) {
    const draft = priceDrafts[p.slug];
    if (draft === undefined) return;
    const pricePaisa = Math.round(Number(draft) * 100);
    if (!Number.isFinite(pricePaisa) || pricePaisa <= 0) {
      setError(`Price for ${p.name} ${p.weight_grams} gm must be more than Rs. 0 — nothing was saved.`);
      setPriceDrafts((d) => { const next = { ...d }; delete next[p.slug]; return next; });
      return;
    }
    if (pricePaisa === p.price_paisa) {
      setPriceDrafts((d) => { const next = { ...d }; delete next[p.slug]; return next; });
      return;
    }
    setPending({
      kind: "price", slug: p.slug,
      name: `${p.name} ${p.weight_grams} gm`,
      pricePaisa, previousPricePaisa: p.price_paisa,
    });
  }
  async function runPending() {
    if (!pending) return;
    setConfirmBusy(true);
    try {
      if (pending.kind === "archive") {
        await adminSend("DELETE", `/api/admin/products/${encodeURIComponent(pending.slug)}`);
        setMsg(`${pending.name} archived — hidden from the shop. Restore it here any time.`);
      } else if (pending.kind === "restore") {
        if (!await patch(pending.slug, { isActive: true })) return;
        setMsg(pending.archived
          ? `${pending.name} restored — visible in the shop again.`
          : `${pending.name} published — live in the shop now.`);
      } else {
        if (!await patch(pending.slug, { pricePaisa: pending.pricePaisa })) return;
        setPriceDrafts((d) => { const next = { ...d }; delete next[pending.slug]; return next; });
        setMsg(`${pending.name} price updated to ${formatNpr(pending.pricePaisa ?? 0)}.`);
      }
      setError("");
      load();
      setPending(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed — nothing was changed.");
      setPending(null);
    } finally {
      setConfirmBusy(false);
    }
  }
  const visible = (Array.isArray(data) ? data : []).filter((p: any) =>
    (statusFilter === "all"
      || (statusFilter === "active" && p.is_active && !p.archived_at)
      || (statusFilter === "draft" && !p.is_active && !p.archived_at)
      || (statusFilter === "archived" && Boolean(p.archived_at))) &&
    `${p.name} ${p.weight_grams} gm ${p.slug} ${p.sku ?? ""}`
      .toLowerCase().includes(search.trim().toLowerCase()));
  const fieldClass = `${inputClass} mt-1 w-full text-base sm:text-sm`;
  const priceChangePct = pending?.kind === "price" && pending.previousPricePaisa
    ? Math.round(((pending.pricePaisa ?? 0) - pending.previousPricePaisa)
        / pending.previousPricePaisa * 100)
    : 0;
  return (
    <AdminShell title="Products" error={data === null ? error : ""}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <LiveBadge lastUpdated={lastUpdated} />
          <Link href="/admin/audit-logs?entity=product&period=all"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-dark underline">
            Product history / audit log
          </Link>
        </div>
        {error && data !== null && <p role="alert" className="font-semibold text-primary-dark">{error}</p>}
        {msg && <p role="status" className="font-semibold text-primary-dark">{msg}</p>}
        {Array.isArray(data) && data.some((p: any) => p.stock === null) && (
          <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-bold">Some products have no stock count.</p>
            <p className="mt-1">Orders are capped at 10 jars per line until counted.{" "}
              <a href="/admin/inventory" className="font-semibold underline">Open Inventory to set stock</a>.</p>
          </div>
        )}
        <Card title="Catalogue (database)">
          {!data ? <PanelSkeleton /> : (
            <>
              <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <Field label="Search products" htmlFor="prod-search">
                  <input id="prod-search" type="search" className={`${inputClass} text-base sm:text-sm`}
                    value={search} onChange={(e) => setSearch(e.target.value)}
                    placeholder="Name, size, slug or SKU" />
                </Field>
                <div className="grid grid-cols-4 gap-1" role="group" aria-label="Filter by status">
                  {(["all", "active", "draft", "archived"] as const).map((f) => (
                    <button key={f} type="button" aria-pressed={statusFilter === f}
                      onClick={() => setStatusFilter(f)}
                      className={`min-h-11 rounded-full px-3 text-sm font-semibold capitalize focus-visible:outline-2 focus-visible:outline-primary-dark ${
                        statusFilter === f
                          ? "bg-primary-dark text-white"
                          : "border border-charcoal/25 bg-white"}`}>
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <p className="mb-2 text-sm text-charcoal/65" role="status">
                Showing {visible.length} of {data.length} product(s). Price,
                archive and restore ask for confirmation first; other fields
                save when you leave the field.
              </p>
              {visible.length === 0 ? (
                <p className="py-6 text-charcoal/65">No products match this search/filter.</p>
              ) : (
            <ul className="divide-y divide-line">
              {visible.map((p: any) => {
                const priceDraft = priceDrafts[p.slug];
                const priceDirty = priceDraft !== undefined
                  && Math.round(Number(priceDraft) * 100) !== p.price_paisa;
                return (
                <li key={p.slug} id={`product-row-${p.slug}`} tabIndex={-1}
                  className={`scroll-mt-24 space-y-4 py-5 outline-none ${
                    highlightSlug === p.slug
                      ? "rounded-2xl bg-amber-50 px-3 ring-2 ring-primary-dark"
                      : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold">{p.name} {p.weight_grams} gm{" "}
                        {p.archived_at
                          ? <Badge tone="red">Archived</Badge>
                          : p.is_active
                            ? <Badge tone="green">Live</Badge>
                            : <Badge tone="amber">Draft</Badge>}</p>
                      <p className="text-sm text-charcoal/65">
                        {formatNpr(p.price_paisa)}
                        {p.compare_at_paisa ? ` · compare-at ${formatNpr(p.compare_at_paisa)}` : ""}
                        {" · stock: "}{p.stock === null ? "unknown (not tracked)" : p.stock}
                        {" · "}/{p.slug}
                      </p>
                    </div>
                    <Link
                      href={`/admin/audit-logs?entity=product&period=all&search=${encodeURIComponent(p.slug)}`}
                      className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-dark underline">
                      History
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div>
                    <label htmlFor={`price-${p.slug}`} className="block text-xs font-semibold">Price (NPR)</label>
                    <input id={`price-${p.slug}`} type="number" inputMode="decimal"
                      min="1" step="1"
                      value={priceDraft ?? String(p.price_paisa / 100)}
                      className={fieldClass}
                      onChange={(e) => setPriceDrafts((d) => ({ ...d, [p.slug]: e.target.value }))}
                      onBlur={() => requestPriceChange(p)} />
                    {priceDirty && (
                      <button type="button" onClick={() => requestPriceChange(p)}
                        className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-primary-dark px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark">
                        Review price change
                      </button>
                    )}
                  </div>
                  <div>
                    <label htmlFor={`sku-${p.slug}`} className="block text-xs font-semibold">SKU</label>
                    <input id={`sku-${p.slug}`} key={`${p.slug}-sku-${p.sku ?? ""}`}
                      defaultValue={p.sku ?? ""} placeholder="Owner SKU"
                      className={fieldClass}
                      onBlur={(e) => { if (e.target.value !== (p.sku ?? "")) patch(p.slug, { sku: e.target.value }); }} />
                  </div>
                  <div>
                    <label htmlFor={`stock-${p.slug}`} className="block text-xs font-semibold">Stock (blank = unknown, logged)</label>
                    <input id={`stock-${p.slug}`} key={`${p.slug}-stock-${p.stock ?? ""}`}
                      type="number" inputMode="numeric" min="0" defaultValue={p.stock ?? ""}
                      className={fieldClass}
                      onBlur={(e) => {
                        const v = e.target.value === "" ? null : Number(e.target.value);
                        if (v !== p.stock) patch(p.slug, { stock: v });
                      }} />
                  </div>
                  <div>
                    <label htmlFor={`threshold-${p.slug}`} className="block text-xs font-semibold">Low-stock threshold</label>
                    <input id={`threshold-${p.slug}`}
                      key={`${p.slug}-threshold-${p.low_stock_threshold ?? 10}`}
                      type="number" inputMode="numeric" min="0"
                      defaultValue={p.low_stock_threshold ?? 10}
                      className={fieldClass}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isInteger(v) && v >= 0 && v !== (p.low_stock_threshold ?? 10))
                          patch(p.slug, { lowStockThreshold: v });
                      }} />
                  </div>
                  </div>
                  <div className="w-full rounded-2xl border border-charcoal/10 p-3">
                    <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
                      <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary-dark"
                        checked={Boolean(p.allow_preorder)}
                        onChange={(e) => patch(p.slug, { allowPreorder: e.target.checked })} />
                      Allow pre-orders when out of stock (Cash on Delivery only, max 10 per order)
                    </label>
                    <label htmlFor={`dispatch-${p.slug}`} className="mt-2 block text-xs font-semibold">Expected dispatch date</label>
                    <input id={`dispatch-${p.slug}`} type="date"
                      key={`${p.slug}-dispatch-${p.preorder_dispatch_date ?? ""}`}
                      className={`${fieldClass} sm:w-52`}
                      defaultValue={p.preorder_dispatch_date ? String(p.preorder_dispatch_date).slice(0, 10) : ""}
                      onBlur={(e) => {
                        const v = e.target.value || null;
                        const current = p.preorder_dispatch_date ? String(p.preorder_dispatch_date).slice(0, 10) : null;
                        if (v !== current) patch(p.slug, { preorderDispatchDate: v });
                      }} />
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
                      <p className="mt-2 text-xs text-charcoal/65">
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
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary-dark">Product images</summary>
                    <div className="mt-3">
                      <ProductImagesEditor
                        initial={Array.isArray(p.images) ? p.images : []}
                        onSave={async (images) => { await patch(p.slug, { images }); }} />
                    </div>
                  </details>
                  <details className="w-full">
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary-dark">Food info (ingredients, allergens, licence…)</summary>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {([
                        ["ingredients","Ingredients",p.ingredients],
                        ["allergens","Allergens",p.allergens],
                        ["netWeight","Net weight",p.net_weight],
                        ["shelfLife","Shelf life",p.shelf_life],
                        ["storage","Storage instructions",p.storage_instructions],
                        ["foodLicence","Food licence no.",p.food_licence],
                      ] as const).map(([key,label,value]) => (
                        <div key={key}>
                          <label htmlFor={`${key}-${p.slug}`} className="block text-xs font-semibold">{label}</label>
                          <input id={`${key}-${p.slug}`} key={`${p.slug}-${key}-${value ?? ""}`}
                            defaultValue={value ?? ""} placeholder="Owner-confirmed only — blank hides it on the storefront"
                            className={fieldClass}
                            onBlur={(e) => { if (e.target.value !== (value ?? "")) patch(p.slug, { [key]: e.target.value }); }} />
                        </div>
                      ))}
                    </div>
                  </details>
                  {p.is_active && !p.archived_at ? (
                    <button type="button" className={`${btnGhost} w-full sm:w-auto`}
                      onClick={() => setPending({ kind: "archive", slug: p.slug, name: `${p.name} ${p.weight_grams} gm` })}>
                      Archive product
                    </button>
                  ) : (
                    <button type="button" className={`${btnGhost} w-full sm:w-auto`}
                      onClick={() => setPending({
                        kind: "restore", slug: p.slug,
                        name: `${p.name} ${p.weight_grams} gm`,
                        archived: Boolean(p.archived_at),
                      })}>
                      {p.archived_at ? "Restore product" : "Publish product"}
                    </button>
                  )}
                </li>
                );
              })}
            </ul>
              )}
            </>
          )}
        </Card>
        <Card title="Add product">
          <p className="mb-4 text-sm text-charcoal/65">
            New products start as a <strong>draft</strong> (hidden from the
            shop). Turn on “Publish live” only when the stock count and all
            food facts below are filled in — the server checks them too.
          </p>
          <form onSubmit={create} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Name" htmlFor="p-name">
              <input id="p-name" className={inputClass} value={form.name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Chicken Pickle" />
            </Field>
            <Field label="Weight (grams)" htmlFor="p-weight">
              <input id="p-weight" type="number" inputMode="numeric" min="1"
                className={inputClass} value={form.weightGrams}
                onChange={(e) => setWeight(e.target.value)} />
            </Field>
            <div>
              <Field label="Slug (product URL)" htmlFor="p-slug">
                <input id="p-slug" className={inputClass} value={form.slug}
                  aria-invalid={slugError ? true : undefined}
                  aria-describedby="p-slug-hint"
                  onChange={(e) => {
                    setSlugTouched(e.target.value !== "");
                    setForm({ ...form, slug: e.target.value });
                  }}
                  placeholder="chicken-pickle-250g" />
              </Field>
              <p id="p-slug-hint" className="mt-1 text-xs text-charcoal/65">
                Auto-filled from name + weight — edit if needed. Lowercase
                letters, numbers and hyphens only.
              </p>
              {slugError && (
                <p role="alert" className="mt-1 text-xs font-semibold text-primary-dark">
                  {slugError}
                </p>
              )}
            </div>
            <Field label="Category" htmlFor="p-category">
              <select id="p-category" className={inputClass}
                value={form.categorySlug} onChange={set("categorySlug")}>
                {categories.map((c: any) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}{c.is_active === false ? " (inactive)" : ""}
                  </option>
                ))}
                {!categories.some((c: any) => c.slug === form.categorySlug) && (
                  <option value={form.categorySlug}>{form.categorySlug}</option>
                )}
              </select>
            </Field>
            <Field label="Price (NPR)" htmlFor="p-price"><input id="p-price" type="number" inputMode="decimal" min="1" className={inputClass} value={form.priceNpr} onChange={set("priceNpr")} /></Field>
            <Field label="Compare-at price (NPR, optional)" htmlFor="p-compare"><input id="p-compare" type="number" inputMode="decimal" min="0" className={inputClass} value={form.compareAtNpr} onChange={set("compareAtNpr")} /></Field>
            <Field label="Stock count (blank = unknown)" htmlFor="p-stock"><input id="p-stock" type="number" inputMode="numeric" min="0" className={inputClass} value={form.stock} onChange={set("stock")} /></Field>
            <Field label="Low-stock threshold (optional)" htmlFor="p-threshold"><input id="p-threshold" type="number" inputMode="numeric" min="0" className={inputClass} value={form.lowStockThreshold} onChange={set("lowStockThreshold")} placeholder="10" /></Field>
            <Field label="SKU (optional)" htmlFor="p-sku"><input id="p-sku" className={inputClass} value={form.sku} onChange={set("sku")} /></Field>
            <Field label="Description" htmlFor="p-desc"><input id="p-desc" className={inputClass} value={form.description} onChange={set("description")} /></Field>
            <div className="sm:col-span-2">
              <p className="text-sm font-bold">Food facts</p>
              <p className="mt-1 text-xs text-charcoal/65">
                Owner-confirmed only. All six (plus a stock count) are
                required before the product can be published live; a draft
                can be saved without them and filled in later.
              </p>
            </div>
            {([
              ["ingredients", "Ingredients"],
              ["allergens", "Allergens"],
              ["netWeight", "Net weight"],
              ["shelfLife", "Shelf life"],
              ["storage", "Storage instructions"],
              ["foodLicence", "Food licence no."],
            ] as const).map(([key, label]) => (
              <Field key={key} label={label} htmlFor={`p-${key}`}>
                <input id={`p-${key}`} className={inputClass}
                  value={form[key]} onChange={set(key)}
                  placeholder="Owner-confirmed only" />
              </Field>
            ))}
            <div className="sm:col-span-2">
              <p className="mb-2 text-sm font-bold">Product images</p>
              <ProductImagesEditor key={formKey} initial={[]}
                onChange={setNewImages} />
            </div>
            <div className="rounded-2xl border border-charcoal/10 p-3 sm:col-span-2">
              <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
                <input type="checkbox"
                  className="h-5 w-5 shrink-0 accent-primary-dark"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })} />
                Publish live in the shop now
              </label>
              <p className="mt-1 text-xs text-charcoal/65">
                {form.isActive
                  ? "Customers will see and can order this product as soon as it is added."
                  : "Off = saved as a draft, hidden from the shop. Publish it later from the list above."}
              </p>
              {form.isActive && gateError && (
                <p role="alert" className="mt-2 text-sm font-semibold text-primary-dark">
                  {gateError}
                </p>
              )}
            </div>
            <div>
              <button className={`${btnPrimary} w-full sm:w-auto`} type="submit"
                disabled={creating}>
                {creating ? "Adding…"
                  : form.isActive ? "Add & publish product" : "Add draft product"}
              </button>
            </div>
          </form>
        </Card>
        <AdminConfirmDialog
          open={pending !== null}
          busy={confirmBusy}
          title={
            pending?.kind === "archive" ? `Archive ${pending.name}?`
            : pending?.kind === "restore"
              ? pending.archived ? `Restore ${pending.name}?`
                : `Publish ${pending.name}?`
            : pending ? `Change price of ${pending.name}?` : ""
          }
          confirmLabel={
            pending?.kind === "archive" ? "Archive product"
            : pending?.kind === "restore"
              ? pending.archived ? "Restore product" : "Publish product"
            : "Save new price"
          }
          cancelLabel={pending?.kind === "price" ? "Keep current price" : "Cancel"}
          onCancel={() => { if (!confirmBusy) setPending(null); }}
          onConfirm={runPending}
          body={pending?.kind === "archive" ? (
            <p>
              It disappears from the shop, homepage and FAQ right away.
              Existing orders, stock count and history are kept, and you can
              restore it here at any time. Nothing is deleted.
            </p>
          ) : pending?.kind === "restore" ? (
            <p>
              It becomes visible and orderable in the shop{" "}
              {pending.archived ? "again " : ""}at its current price and
              stock count. Publishing needs a stock count and all food
              facts filled in — if any are missing, nothing changes and
              the missing items are listed.
            </p>
          ) : pending ? (
            <>
              <p>
                Price changes from{" "}
                <strong>{formatNpr(pending.previousPricePaisa ?? 0)}</strong> to{" "}
                <strong>{formatNpr(pending.pricePaisa ?? 0)}</strong>
                {priceChangePct !== 0 && ` (${priceChangePct > 0 ? "+" : ""}${priceChangePct}%)`}.
                The shop, homepage and FAQ update immediately; orders already
                placed keep the price the customer agreed to.
              </p>
              {Math.abs(priceChangePct) >= 20 && (
                <p role="alert" className="mt-2 font-semibold text-primary-dark">
                  This is a large change — double-check the amount before saving.
                </p>
              )}
            </>
          ) : null}
        />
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
        {data === null ? <PanelSkeleton /> : render(data, load)}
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
                <p className="text-sm text-charcoal/65">{c.slug} · {c.description}</p></div>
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
                  {prod.name} {prod.weightGrams} gm — {formatNpr(prod.pricePaisa)}
                </option>
              ))}
            </select>
          </Field>
          <p className="mt-1 text-xs text-charcoal/65">
            Preview only: coupons apply storewide; product scope is not stored.
          </p>
        </div>
        <ul className="divide-y divide-line">
          {data.map((c: any) => (
            <li key={c.code} className="py-3 flex flex-wrap items-center gap-3">
              <div className="flex-1"><p className="font-bold">{c.code} {!c.is_active && <Badge tone="red">Inactive</Badge>}</p>
                <p className="text-sm text-charcoal/65">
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
                    return ` · saves ${formatNpr(off)} on ${prod.name} ${prod.weightGrams} gm`;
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
        {!data ? <PanelSkeleton /> : (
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
    return prod ? `${prod.name} ${prod.weightGrams} gm` : slug;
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
                  {prod.name} {prod.weightGrams} gm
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
          {!tickets.data ? <PanelSkeleton />
            : tickets.data.length === 0 ? <p className="text-charcoal/65">No tickets yet.</p> : (
            <ul className="divide-y divide-line">
              {tickets.data.map((t: any) => (
                <li key={t.id} className="py-3 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => openThread(t.id)}
                    aria-pressed={selectedId === t.id}
                    className={`flex-1 min-w-0 text-left rounded-xl focus-visible:outline-2 focus-visible:outline-primary-dark ${selectedId === t.id ? "ring-2 ring-primary-dark px-2 py-1" : ""}`}>
                    <span className="block font-bold">{t.id} — {t.subject}</span>
                    <span className="block text-sm text-charcoal/65">{t.customer_name} · {t.email} · {t.category} · {t.priority} priority</span>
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
              <p className="text-sm text-charcoal/65">
                {thread.customerName} · {thread.email} · {thread.category}
                {thread.orderId ? ` · order ${thread.orderId}` : ""}
                {" · "}{String(thread.status).replace(/_/g, " ")}
              </p>
              <ul className="mt-4 space-y-3">
                {(thread.messages ?? []).map((m: any, i: number) => (
                  <li key={i} className="rounded-2xl border border-charcoal/10 p-3">
                    <p className="text-sm font-semibold">{m.author}
                      <span className="ml-2 font-normal text-charcoal/65">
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
          {!contact.data ? <PanelSkeleton />
            : contact.data.length === 0 ? <p className="text-charcoal/65">No contact messages yet.</p> : (
            <ul className="divide-y divide-line">
              {contact.data.map((m: any) => (
                <li key={m.id} className="py-3">
                  <p className="font-bold">{m.subject}</p>
                  <p className="text-sm text-charcoal/65">{m.name} · {m.email}{m.phone ? ` · ${m.phone}` : ""} · {new Date(m.created_at).toLocaleString("en-GB")}</p>
                  <p className="text-sm mt-1 whitespace-pre-wrap">{m.message}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Newsletter subscribers">
          {!newsletter.data ? <PanelSkeleton />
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
                {c.registered || c.clerk_user_id ? " · registered" : " · guest"}</span>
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
  // Deep links (e.g. a product's History link) pre-fill the filters:
  // /admin/audit-logs?entity=product&period=all&search=<slug>
  const initial = typeof window === "undefined"
    ? new URLSearchParams()
    : new URLSearchParams(window.location.search);
  const initialPeriod = initial.get("period");
  const [period, setPeriod] = useState<PeriodId>(
    initialPeriod === "today" || initialPeriod === "7d"
      || initialPeriod === "30d" || initialPeriod === "all"
      ? initialPeriod : "30d");
  const [actor, setActor] = useState(initial.get("actor") ?? "");
  const [action, setAction] = useState(initial.get("action") ?? "");
  const [entity, setEntity] = useState(initial.get("entity") ?? "");
  const [search, setSearch] = useState(initial.get("search") ?? "");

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
    <AdminShell title="History / Audit Logs" error={rows === null ? error : ""}>
      <div className="space-y-6">
      <AdminHealthReadinessCard />
      <Card title="History / Audit Logs">
        <p className="mb-4 text-sm text-charcoal/65">
          Every admin change — prices, archive/restore, orders, refunds,
          settings — with who did it and before/after values where recorded.
        </p>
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
        {rows === null ? <PanelSkeleton />
          : rows.length === 0 ? <p className="text-charcoal/65">No audit entries match these filters.</p> : (
          <ul className="divide-y divide-line text-sm">
            {rows.map((a: any) => (
              <li key={a.id} className="py-2.5">
                <div className="flex flex-wrap justify-between gap-2">
                  <span><strong>{a.action}</strong> {a.detail} · {a.actor}
                    {a.actor_role ? ` (${a.actor_role})` : ""}
                    {a.entity ? ` · ${a.entity} ${a.entity_id}` : ""}</span>
                  <span className="text-charcoal/65">{new Date(a.created_at).toLocaleString("en-GB")}</span>
                </div>
                {(a.before_json || a.after_json) && (
                  <p className="mt-1 text-xs text-charcoal/65">
                    {a.before_json && <>Before: {diffText(a.before_json)} </>}
                    {a.after_json && <>→ After: {diffText(a.after_json)}</>}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      </div>
    </AdminShell>
  );
}

