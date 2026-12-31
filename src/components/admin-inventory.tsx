"use client";

/**
 * Real inventory screen (Prompt 6): per-variant stock / threshold /
 * status, last movement, last restock, 30-day sold + days cover +
 * cost per jar (report), filters + search, single + bulk adjustment
 * with a shared reason, restock form, expandable movement history.
 * Data: /api/inventory (+ /bulk, /restock). Stock "unknown" = not
 * counted yet — never shown as a number.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { LiveBadge, useLivePoll } from "./live-refresh";
import Link from "next/link";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, Stat } from "./dashboard";
import { Field, inputClass } from "./ui";
import { formatNpr } from "@/lib/money";
import { PanelSkeleton } from "@/components/delayed-skeleton";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function fetchJson(url: string) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Could not load.");
  return body;
}
async function sendJson(method: string, url: string, body: unknown) {
  const res = await fetch(url, {
    method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

const STATUS_BADGE: Record<string, { tone: "green" | "amber" | "red" | "neutral"; label: string }> = {
  in: { tone: "green", label: "In stock" },
  low: { tone: "amber", label: "Low stock" },
  out: { tone: "red", label: "Out of stock" },
  unknown: { tone: "neutral", label: "Not counted" },
};

function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB",
    { day: "numeric", month: "short", year: "numeric" });
}
function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-GB",
    { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export function RealInventoryPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [deltas, setDeltas] = useState<Record<string, string>>({});
  const [setTos, setSetTos] = useState<Record<string, string>>({});
  const [bulkReason, setBulkReason] = useState("");
  const [bulkKind, setBulkKind] = useState("manual");
  const [history, setHistory] = useState<Record<string, any>>({});
  const [openSlug, setOpenSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [restock, setRestock] = useState({
    slug: "", quantity: "", supplier: "", unitCostNpr: "",
    batch: "", expiryDate: "",
  });

  const prevStock = useRef<Record<string, number | null>>({});
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  const load = useCallback(() => {
    fetchJson("/api/inventory")
      .then((b) => {
        const nextChanged: Record<string, boolean> = {};
        for (const p of b.products ?? []) {
          if (p.slug in prevStock.current && prevStock.current[p.slug] !== p.stock)
            nextChanged[p.slug] = true;
          prevStock.current[p.slug] = p.stock;
        }
        if (Object.keys(nextChanged).length) {
          setChanged(nextChanged);
          window.setTimeout(() => setChanged({}), 4000);
        }
        setData(b); setError("");
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  const lastUpdated = useLivePoll(load, 7000);

  const products: any[] = useMemo(() => {
    const order: Record<string, number> = { unknown: 0, out: 1, low: 2, in: 3 };
    const rows = [...(data?.products ?? [])].sort(
      (a: any, b: any) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
    return rows.filter((p: any) =>
      (filter === "all" || p.status === filter) &&
      (`${p.name} ${p.weight_grams} gm ${p.slug} ${p.sku ?? ""}`
        .toLowerCase().includes(search.trim().toLowerCase())));
  }, [data, filter, search]);

  async function act(fn: () => Promise<unknown>, okMsg: string) {
    setBusy(true); setMsg("");
    try {
      await fn();
      setMsg(okMsg);
      setHistory({});
      load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Request failed");
    } finally { setBusy(false); }
  }

  function adjustOne(p: any) {
    const delta = Number(deltas[p.slug]);
    if (!Number.isInteger(delta) || delta === 0)
      return setMsg(`Enter a non-zero whole-number adjustment for ${p.name} ${p.weight_grams} gm.`);
    if (!bulkReason.trim())
      return setMsg("Enter a reason first — every stock change needs one.");
    act(async () => {
      await sendJson("POST", "/api/inventory", {
        slug: p.slug, delta, reason: bulkReason.trim(), kind: bulkKind,
      });
      setDeltas({ ...deltas, [p.slug]: "" });
    }, `Stock adjusted for ${p.name} ${p.weight_grams} gm and logged.`);
  }

  function setAbsolute(p: any) {
    const value = Number(setTos[p.slug]);
    if (!Number.isInteger(value) || value < 0)
      return setMsg(`Enter a whole number of 0 or more to set ${p.name} ${p.weight_grams} gm stock.`);
    if (!bulkReason.trim())
      return setMsg("Enter a reason first — every stock change needs one.");
    act(async () => {
      await sendJson("POST", "/api/inventory", {
        slug: p.slug, setTo: value, reason: bulkReason.trim(),
      });
      setSetTos({ ...setTos, [p.slug]: "" });
    }, `Stock set to ${value} for ${p.name} ${p.weight_grams} gm and logged.`);
  }

  function adjustBulk() {
    const items = (data?.products ?? [])
      .map((p: any) => ({ slug: p.slug, delta: Number(deltas[p.slug]) }))
      .filter((i: any) => Number.isInteger(i.delta) && i.delta !== 0);
    if (items.length === 0)
      return setMsg("Enter an adjustment quantity on at least one row for bulk adjust.");
    if (!bulkReason.trim())
      return setMsg("Enter the shared reason for the bulk adjustment.");
    act(async () => {
      await sendJson("POST", "/api/inventory/bulk", {
        items, reason: bulkReason.trim(), kind: bulkKind,
      });
      setDeltas({});
    }, `Bulk adjustment applied to ${items.length} variant(s) — all logged with the shared reason.`);
  }

  async function toggleHistory(slug: string) {
    if (openSlug === slug) return setOpenSlug("");
    setOpenSlug(slug);
    if (!history[slug]) {
      try {
        const h = await fetchJson(`/api/inventory?slug=${encodeURIComponent(slug)}`);
        setHistory({ ...history, [slug]: h });
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "Could not load history");
      }
    }
  }

  function submitRestock(e: FormEvent) {
    e.preventDefault();
    const slug = restock.slug || data?.products?.[0]?.slug;
    if (!slug) return setMsg("No product to restock yet.");
    act(async () => {
      await sendJson("POST", "/api/inventory/restock", {
        slug,
        quantity: Number(restock.quantity),
        supplier: restock.supplier.trim(),
        unitCostPaisa: restock.unitCostNpr === ""
          ? null : Math.round(Number(restock.unitCostNpr) * 100),
        batch: restock.batch.trim() || undefined,
        expiryDate: restock.expiryDate || null,
      });
      setRestock({ slug: "", quantity: "", supplier: "", unitCostNpr: "",
        batch: "", expiryDate: "" });
    }, "Restock recorded — purchase saved and stock increased.");
  }

  if (!data)
    return (
      <DashboardShell kind="admin" title="Inventory" real>
        {error ? (
          <Card>
            <p className="font-bold text-lg">Admin access needed</p>
            <p className="text-charcoal/65 mt-2">{error}</p>
            <p className="text-charcoal/65 mt-2 text-sm">
              Sign in with an email listed in ADMIN_EMAILS (or an inventory
              role), then reload.
            </p>
          </Card>
        ) : <Card><PanelSkeleton /></Card>}
      </DashboardShell>
    );

  const s = data.summary;
  return (
    <DashboardShell kind="admin" title="Inventory" real>
      <div className="space-y-6">
        <LiveBadge lastUpdated={lastUpdated} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat accent="green" label="In stock" value={String(s.inStock)}
            hint="Above low-stock threshold" />
          <Stat label="Low stock" value={String(s.low)}
            hint="At or below threshold" />
          <Stat label="Out of stock" value={String(s.out)}
            hint="Counted at zero — cannot be ordered" />
          <Stat accent="charcoal" label="Not counted" value={String(s.unknown)}
            hint="Stock unknown — orders still accepted" />
        </div>
        {msg && <p role="status" className="text-sm font-semibold text-charcoal/80">{msg}</p>}
        {s.unknown > 0 && (
          <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-bold">{s.unknown} variant(s) have no stock count yet.</p>
            <p className="mt-1">Until counted, each order is capped at 10 jars per line and the storefront says “Availability to confirm”. Count the jars and use “Set to” below.</p>
          </div>
        )}
        {(data.products ?? []).some((p: any) => p.status !== "in") && (
          <Card title="Needs attention">
            <ul className="space-y-2 text-sm">
              {(data.products ?? []).filter((p: any) => p.status !== "in").map((p: any) => (
                <li key={p.slug} className="flex flex-wrap items-center gap-2">
                  <strong>{p.name} {p.weight_grams} gm</strong>
                  <Badge tone={STATUS_BADGE[p.status]?.tone ?? "neutral"}>{STATUS_BADGE[p.status]?.label ?? p.status}</Badge>
                  <span className="text-charcoal/65">{p.stock === null ? "not counted — set the real count below" : `${p.stock} left — top up via Restock below`}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card title="Stock by variant — report (30 days)">
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-semibold">Filter
              <select aria-label="Filter by stock status" className={`${inputClass} mt-1.5`}
                value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">All variants</option>
                <option value="low">Low stock</option>
                <option value="out">Out of stock</option>
                <option value="unknown">Not counted</option>
                <option value="in">In stock</option>
              </select></label>
            <label className="text-sm font-semibold">Search
              <input aria-label="Search variants" className={`${inputClass} mt-1.5`}
                placeholder="Name, weight, SKU…" value={search}
                onChange={(e) => setSearch(e.target.value)} /></label>
            <div className="flex items-end">
              <a className={btnGhost} href="/api/inventory?format=csv">
                Export inventory CSV
              </a>
            </div>
          </div>
          <div className="mb-4 grid gap-3 rounded-2xl bg-warm p-4 sm:grid-cols-3">
            <label className="text-sm font-semibold">Adjustment type
              <select aria-label="Adjustment type" className={`${inputClass} mt-1.5`}
                value={bulkKind} onChange={(e) => setBulkKind(e.target.value)}>
                <option value="manual">Manual adjustment</option>
                <option value="damage">Damage / spoilage</option>
                <option value="correction">Correction (recount)</option>
              </select></label>
            <label className="text-sm font-semibold sm:col-span-2">
              Reason (shared by bulk adjust, required)
              <input aria-label="Adjustment reason" className={`${inputClass} mt-1.5`}
                placeholder="e.g. Weekly count, 2 jars broken"
                value={bulkReason} onChange={(e) => setBulkReason(e.target.value)} />
            </label>
          </div>

          {products.length === 0
            ? <p className="text-charcoal/65">No variants match this filter.</p>
            : (
              <ul className="divide-y divide-line">
                {products.map((p: any) => {
                  const badge = STATUS_BADGE[p.status] ?? STATUS_BADGE.unknown;
                  const h = history[p.slug];
                  return (
                    <li key={p.slug} className={`py-4 rounded-2xl px-3 -mx-3 transition-colors duration-700 ${changed[p.slug] ? "bg-warning-soft" : ""}`}>
                      <div className="flex flex-wrap items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-bold">
                            {p.name} {p.weight_grams} gm{" "}
                            <Badge tone={badge.tone}>{badge.label}</Badge>
                            {!p.is_active && <Badge tone="red">Archived</Badge>}
                          </p>
                          <p className="mt-1 text-sm text-charcoal/65">
                            Stock: <strong className="text-charcoal">
                              {p.stock === null ? "unknown (not counted)" : p.stock}
                            </strong>
                            {" · "}threshold {p.low_stock_threshold}
                            {" · "}sold 30d: {p.sold30}
                            {" · "}days cover: {p.daysCover === null ? "—" : p.daysCover}
                            {" · "}cost/jar: {p.last_unit_cost_paisa === null ||
                              p.last_unit_cost_paisa === undefined
                              ? "—" : formatNpr(p.last_unit_cost_paisa)}
                          </p>
                          <p className="mt-0.5 text-sm text-charcoal/65">
                            Last movement: {p.last_movement_at
                              ? `${p.last_movement_delta > 0 ? "+" : ""}${p.last_movement_delta} (${p.last_movement_kind}) ${fmtDateTime(p.last_movement_at)}`
                              : "none yet"}
                            {" · "}Last restock: {p.last_restock_at
                              ? `${fmtDate(p.last_restock_at)}${p.last_restock_supplier ? ` from ${p.last_restock_supplier}` : ""}`
                              : "none recorded"}
                          </p>
                        </div>
                        <label className="text-xs font-semibold">Adjust ±
                          <input type="number" aria-label={`Adjustment for ${p.name} ${p.weight_grams} gm`}
                            className={`${inputClass} mt-1 w-24`} placeholder="+10 / -2"
                            value={deltas[p.slug] ?? ""}
                            onChange={(e) => setDeltas({ ...deltas, [p.slug]: e.target.value })} />
                        </label>
                        <label className="text-xs font-semibold">Set to (absolute)
                          <input type="number" min="0" aria-label={`Set stock to for ${p.name} ${p.weight_grams} gm`}
                            className={`${inputClass} mt-1 w-24`} placeholder="e.g. 40"
                            value={setTos[p.slug] ?? ""}
                            onChange={(e) => setSetTos({ ...setTos, [p.slug]: e.target.value })} />
                        </label>
                        <label className="text-xs font-semibold">Threshold
                          <input type="number" min="0"
                            aria-label={`Low-stock threshold for ${p.name} ${p.weight_grams} gm`}
                            className={`${inputClass} mt-1 w-24`}
                            defaultValue={p.low_stock_threshold}
                            onBlur={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isInteger(v) && v >= 0 && v !== p.low_stock_threshold)
                                act(() => sendJson("PATCH", "/api/inventory",
                                  { slug: p.slug, lowStockThreshold: v }),
                                  `Threshold updated for ${p.name} ${p.weight_grams} gm.`);
                            }} />
                        </label>
                        <div className="flex gap-2">
                          <button className={btnPrimary} disabled={busy}
                            onClick={() => adjustOne(p)}>Adjust</button>
                          <button className={btnGhost} disabled={busy}
                            onClick={() => setAbsolute(p)}>Set to</button>
                          <button className={btnGhost}
                            aria-expanded={openSlug === p.slug}
                            onClick={() => toggleHistory(p.slug)}>
                            {openSlug === p.slug ? "Hide history" : "History"}
                          </button>
                        </div>
                      </div>
                      {openSlug === p.slug && (
                        <div className="mt-3 rounded-2xl bg-warm p-4 text-sm">
                          {!h ? <p className="text-charcoal/65">Loading history…</p> : (<>
                            <p className="font-bold">Movement history</p>
                            {h.movements.length === 0
                              ? <p className="mt-1 text-charcoal/65">No movements recorded yet.</p>
                              : (
                                <ul className="mt-2 space-y-1.5">
                                  {h.movements.map((m: any) => (
                                    <li key={m.id} className="flex flex-wrap justify-between gap-2">
                                      <span>
                                        <strong>{m.delta > 0 ? `+${m.delta}` : m.delta}</strong>
                                        {m.stock_after !== null ? ` → ${m.stock_after}` : " → unknown"}
                                        {" · "}{m.kind} · {m.reason}
                                        {m.note ? ` · ${m.note}` : ""}
                                        {m.order_id ? ` · ${m.order_id}` : ""}
                                        {" · "}{m.actor}
                                      </span>
                                      <span className="text-charcoal/65">
                                        {fmtDateTime(m.created_at)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            {h.purchases.length > 0 && (<>
                              <p className="mt-4 font-bold">Restocks</p>
                              <ul className="mt-2 space-y-1.5">
                                {h.purchases.map((r: any) => (
                                  <li key={r.id} className="flex flex-wrap justify-between gap-2">
                                    <span>
                                      +{r.quantity} from {r.supplier || "—"}
                                      {r.unit_cost_paisa !== null
                                        ? ` · ${formatNpr(r.unit_cost_paisa)}/jar` : ""}
                                      {r.batch ? ` · batch ${r.batch}` : ""}
                                      {r.expiry_date ? ` · expiry ${fmtDate(r.expiry_date)}` : ""}
                                    </span>
                                    <span className="text-charcoal/65">
                                      {fmtDate(r.created_at)} · {r.actor}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </>)}
                          </>)}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button className={btnPrimary} disabled={busy} onClick={adjustBulk}>
              Bulk adjust entered rows (shared reason)
            </button>
            <p className="text-sm text-charcoal/65">
              Every change writes a ledger movement with reason + actor.
              Low-stock alerts go to{" "}
              <Link href="/admin/notifications" className="font-semibold text-primary-dark underline">
                Admin notifications
              </Link>.
            </p>
          </div>
        </Card>

        <Card title="Restock (purchase in)">
          <form onSubmit={submitRestock} className="grid gap-4 sm:grid-cols-3" noValidate>
            <Field label="Variant" htmlFor="r-slug">
              <select id="r-slug" className={inputClass}
                value={restock.slug || data.products[0]?.slug || ""}
                onChange={(e) => setRestock({ ...restock, slug: e.target.value })}>
                {data.products.map((p: any) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name} {p.weight_grams} gm
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Quantity (jars)" htmlFor="r-qty">
              <input id="r-qty" type="number" min="1" required className={inputClass}
                value={restock.quantity}
                onChange={(e) => setRestock({ ...restock, quantity: e.target.value })} />
            </Field>
            <Field label="Supplier" htmlFor="r-supplier">
              <input id="r-supplier" required className={inputClass}
                value={restock.supplier}
                onChange={(e) => setRestock({ ...restock, supplier: e.target.value })} />
            </Field>
            <Field label="Unit cost per jar (NPR, optional)" htmlFor="r-cost">
              <input id="r-cost" type="number" min="0" step="0.01" className={inputClass}
                value={restock.unitCostNpr}
                onChange={(e) => setRestock({ ...restock, unitCostNpr: e.target.value })} />
            </Field>
            <Field label="Batch (optional)" htmlFor="r-batch">
              <input id="r-batch" className={inputClass} value={restock.batch}
                onChange={(e) => setRestock({ ...restock, batch: e.target.value })} />
            </Field>
            <Field label="Expiry date (optional)" htmlFor="r-expiry">
              <input id="r-expiry" type="date" className={inputClass}
                value={restock.expiryDate}
                onChange={(e) => setRestock({ ...restock, expiryDate: e.target.value })} />
            </Field>
            <div><button className={btnPrimary} type="submit" disabled={busy}>
              Record restock
            </button></div>
          </form>
          {data.purchases.length > 0 && (
            <ul className="mt-5 space-y-2 text-sm">
              {data.purchases.slice(0, 10).map((r: any) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2">
                  <span>
                    <strong>{r.product_slug}</strong> +{r.quantity} from {r.supplier || "—"}
                    {r.unit_cost_paisa !== null ? ` · ${formatNpr(r.unit_cost_paisa)}/jar` : ""}
                    {r.batch ? ` · batch ${r.batch}` : ""}
                    {r.expiry_date ? ` · expiry ${fmtDate(r.expiry_date)}` : ""}
                  </span>
                  <span className="text-charcoal/65">{fmtDate(r.created_at)} · {r.actor}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent stock movements">
          {data.movements.length === 0
            ? <p className="text-charcoal/65">No movements recorded yet.</p>
            : (
              <ul className="space-y-2 text-sm">
                {data.movements.slice(0, 30).map((m: any) => (
                  <li key={m.id} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2">
                    <span>
                      <strong>{m.product_slug}</strong>{" "}
                      {m.delta > 0 ? `+${m.delta}` : m.delta}
                      {m.stock_after !== null ? ` → ${m.stock_after}` : " → unknown"}
                      {" · "}{m.kind} · {m.reason}
                      {m.order_id ? ` · ${m.order_id}` : ""} · {m.actor}
                    </span>
                    <span className="text-charcoal/65">{fmtDateTime(m.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
        </Card>
      </div>
    </DashboardShell>
  );
}
