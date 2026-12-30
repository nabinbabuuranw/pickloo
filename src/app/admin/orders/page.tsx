"use client";
import { useCallback, useEffect, useState } from "react";
import { useBackend } from "@/components/use-backend";
import { deliveryChargeLabel, type RealOrder } from "@/lib/orders-shared";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Invoice, OrderRow, OrderTimeline, statusTone } from "@/components/order-ui";
import { PrinterIcon } from "@/components/bill";
import Link from "next/link";
import { inputClass } from "@/components/ui";
import { formatNpr } from "@/lib/money";
import { formatOrderAge } from "@/lib/orders-query";
import type { PeriodId } from "@/lib/periods";
import { PeriodToggle } from "@/components/period-toggle";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, can, nextOrderStatuses, transitionOrder, withAudit, type OrderStatus } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoAdminOrdersPage() {
  const { db, role, update } = useDemo();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [note, setNote] = useState("");
  const canWrite = can(role, "orders:write");
  const orders = db.orders.filter((o) =>
    (filter === "all" || o.status === filter) &&
    (o.id + o.customerName + o.phone).toLowerCase().includes(query.toLowerCase()));
  const selected = db.orders.find((o) => o.id === selectedId) ?? orders[0];
  function changeStatus(status: OrderStatus) {
    if (!selected || !canWrite) return;
    update((d) => withAudit(
      transitionOrder(d, selected.id, status, role), role, "order.status",
      `${selected.id} -> ${ORDER_STATUS_LABELS[status]} (demo)`));
  }
  return (
    <DashboardShell kind="admin" title="Orders (demo)">
      <PermissionGate permission="orders:read">
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          <Card title={`Demo orders (${orders.length})`}>
            <div className="grid gap-3 sm:grid-cols-2 mb-4">
              <label className="text-sm font-semibold">Status
                <select aria-label="Filter by status" className={`${inputClass} mt-1.5`} value={filter}
                  onChange={(e) => setFilter(e.target.value)}>
                  <option value="all">All</option>
                  {ORDER_STATUSES.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>)}
                </select></label>
              <label className="text-sm font-semibold">Search
                <input aria-label="Search demo orders" className={`${inputClass} mt-1.5`} placeholder="Order ID, name, phone"
                  value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            </div>
            {orders.length === 0 ? <p className="text-charcoal/65 py-6 text-center">No demo orders match.</p> : (
              <div className="space-y-3">{orders.map((o) => (
                <button key={o.id} type="button" onClick={() => setSelectedId(o.id)}
                  className={`block w-full text-left rounded-2xl focus-visible:outline-2 focus-visible:outline-primary-dark ${selected?.id === o.id ? "ring-2 ring-primary-dark" : ""}`}
                  aria-pressed={selected?.id === o.id}>
                  <OrderRow order={o} href="/admin/orders" />
                </button>))}</div>
            )}
          </Card>
          {selected ? (
            <div className="space-y-6">
              <Card title={`${selected.id} — demo order detail`}>
                <div className="flex flex-wrap gap-2 mb-4">
                  <Badge tone={statusTone(selected.status)}>{ORDER_STATUS_LABELS[selected.status]}</Badge>
                  <Badge tone={statusTone(selected.paymentStatus)}>COD {selected.paymentStatus}</Badge>
                  <Badge>{formatNpr(selected.totalPaisa)} total (demo)</Badge>
                </div>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-charcoal/65">Customer (demo)</dt><dd className="font-semibold">{selected.customerName} · {selected.phone}</dd></div>
                  <div><dt className="text-charcoal/65">Address</dt><dd className="font-semibold">{selected.address}, {selected.locality}, {selected.city}, {selected.district}, {selected.province}</dd></div>
                  <div><dt className="text-charcoal/65">Items</dt><dd className="font-semibold">{selected.items.map((i) => `${i.name} ${i.weightGrams}g ×${i.quantity}`).join(", ")}</dd></div>
                  <div><dt className="text-charcoal/65">Delivery charge</dt><dd className="font-semibold">{selected.deliveryPaisa === null ? "To be confirmed" : formatNpr(selected.deliveryPaisa)}</dd></div>
                </dl>
                {!canWrite && <p className="text-sm text-charcoal/65 mt-4">Demo role “{role}” can read orders but not change them (needs orders:write).</p>}
                <div className="flex flex-wrap gap-2 mt-5" role="group" aria-label="Change demo order status">
                  {nextOrderStatuses(selected.status).length === 0
                    ? <p className="text-sm text-charcoal/65">{ORDER_STATUS_LABELS[selected.status]} is a final status — no further changes.</p>
                    : nextOrderStatuses(selected.status).map((s) => (
                      <button key={s} disabled={!canWrite}
                        className={s === "cancelled" ? btnGhost : btnPrimary}
                        onClick={() => changeStatus(s)}>
                        {s === "cancelled" ? "Cancel order" : `Mark ${ORDER_STATUS_LABELS[s]}`}</button>
                    ))}
                </div>
                <div className="mt-6"><h3 className="font-extrabold mb-3">Timeline</h3><OrderTimeline order={selected} /></div>
                <div className="mt-6">
                  <h3 className="font-extrabold mb-2">Internal notes (staff only, demo)</h3>
                  {selected.internalNotes.length === 0
                    ? <p className="text-sm text-charcoal/65">No internal notes.</p>
                    : <ul className="text-sm space-y-1">{selected.internalNotes.map((n, i) => <li key={i}>• {n}</li>)}</ul>}
                  <div className="flex gap-2 mt-3">
                    <label className="sr-only" htmlFor="internal-note">Add internal note</label>
                    <input id="internal-note" className={inputClass} value={note} placeholder="Add internal note…"
                      onChange={(e) => setNote(e.target.value)} />
                    <button className={btnGhost} disabled={!canWrite || note.trim().length < 2}
                      onClick={() => { update((d) => {
                        const o = d.orders.find((x) => x.id === selected.id);
                        if (o) o.internalNotes.push(note.trim());
                        withAudit(d, role, "order.note", selected.id);
                      }); setNote(""); }}>Add</button>
                  </div>
                </div>
              </Card>
              <Invoice order={selected} />
            </div>
          ) : <Card><p className="text-charcoal/65">Select a demo order.</p></Card>}
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

function RealAdminOrdersPage() {
  // Triage defaults: pending + confirmed, today (Nepal), oldest first —
  // the orders that need a confirmation call, in the order they arrived.
  const [orders, setOrders] = useState<RealOrder[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("triage");
  const [period, setPeriod] = useState<PeriodId>("today");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [selectedDetail, setSelectedDetail] = useState<RealOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      period, page: String(page), pageSize: String(pageSize), sort: "oldest",
    });
    if (filter === "triage") params.set("status", "pending,confirmed");
    else if (filter !== "all") params.set("status", filter);
    if (search) params.set("search", search);
    try {
      const res = await fetch(`/api/admin/orders?${params}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setOrders(data.orders);
        setTotal(data.total ?? data.orders.length);
        setError("");
      } else setError(data.error ?? "Could not load orders.");
    } catch {
      setError("Could not load orders.");
    } finally { setLoading(false); }
  }, [filter, period, search, page]);
  useEffect(() => { load(); }, [load]);
  const selectedForAttempts = selectedDetail?.id ?? selectedId;
  useEffect(() => {
    if (!selectedForAttempts) { setAttempts([]); return; }
    fetch(`/api/admin/orders/${encodeURIComponent(selectedForAttempts)}`)
      .then((r) => r.json()).then((b) => setAttempts(b.attempts ?? []))
      .catch(() => setAttempts([]));
  }, [selectedForAttempts]);
  // Debounced search resets to the first page.
  useEffect(() => {
    const t = setTimeout(() => { setSearch(query.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [query]);

  const visible = orders ?? [];
  const selected = selectedDetail && selectedDetail.id === selectedId
    ? selectedDetail
    : visible.find((o) => o.id === selectedId) ?? visible[0];
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  function exportCsv() {
    const cell = (v: string | number) => {
      const text = String(v);
      const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = [
      ["order_id","created_at","customer","phone","district","items","subtotal_npr","discount_npr","coupon","total_npr","status","payment_status"],
      ...visible.map((o) => [o.id, o.createdAt, o.customerName, o.phone, o.district,
        o.items.map((i) => `${i.name} ${i.weightGrams}g x${i.quantity}`).join("; "),
        o.subtotalPaisa / 100, o.discountPaisa / 100, o.couponCode,
        o.totalPaisa / 100, o.status, o.paymentStatus]),
    ];
    const blob = new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")],
      { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "pickloo-orders.csv"; a.click();
    URL.revokeObjectURL(url);
  }
  async function changeStatus(status: OrderStatus) {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(selected.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not update status.");
      setSelectedId(data.order.id);
      setSelectedDetail(data.order);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update status.");
    } finally { setBusy(false); }
  }
  return (
    <DashboardShell kind="admin" title="Orders" real>
      {error && orders === null ? (
        <Card><p className="font-bold text-lg">Admin access needed</p>
          <p className="text-charcoal/65 mt-2">{error}</p>
          <p className="text-charcoal/65 mt-2 text-sm">Sign in with an email listed in ADMIN_EMAILS, then reload this page.</p></Card>
      ) : (
      <div className="grid gap-6 xl:grid-cols-2 items-start">
        <Card title={`Orders (${total}) — oldest first`}>
          <div className="mb-4 space-y-3">
            <PeriodToggle value={period} onChange={(p) => { setPeriod(p); setPage(1); }} label="Orders period" />
            {period === "today" && filter === "triage" && (
              <p className="text-sm text-charcoal/65">
                Showing today&apos;s pending + confirmed orders. Older waiting
                orders: switch the period to Last 7 days or All time.
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold">Status
                <select aria-label="Filter by status" className={`${inputClass} mt-1.5`} value={filter}
                  onChange={(e) => { setFilter(e.target.value); setPage(1); }}>
                  <option value="triage">Needs action (pending + confirmed)</option>
                  <option value="all">All statuses</option>
                  {ORDER_STATUSES.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>)}
                </select></label>
              <label className="text-sm font-semibold">Search
                <input aria-label="Search orders" className={`${inputClass} mt-1.5`} placeholder="PKL-123456, name, phone"
                  value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={btnGhost} onClick={load} disabled={loading}>
                {loading ? "Refreshing…" : "Refresh"}</button>
              <button className={btnGhost} onClick={exportCsv} disabled={visible.length === 0}>
                Export CSV (this page, {visible.length})</button>
            </div>
          </div>
          {error && <p role="alert" className="text-primary-dark mb-3">{error}</p>}
          {orders === null ? <PanelSkeleton />
            : visible.length === 0 ? <p className="text-charcoal/65 py-6 text-center">No orders match. Try a wider period.</p> : (
            <div className="space-y-3">{visible.map((o) => (
              <div key={o.id} className={`rounded-2xl ${selected?.id === o.id ? "ring-2 ring-primary-dark" : ""}`}>
                <div className="flex items-start gap-2">
                  <button type="button"
                    onClick={() => { setSelectedId(o.id); setSelectedDetail(o); }}
                    className="block w-full text-left rounded-2xl focus-visible:outline-2 focus-visible:outline-primary-dark"
                    aria-pressed={selected?.id === o.id}>
                    <OrderRow order={o} href="/admin/orders" />
                    <span className="mt-1 flex flex-wrap gap-2">
                      <Badge tone={o.status === "pending" ? "amber" : "neutral"}>
                        {formatOrderAge(o.createdAt)} · {new Date(o.createdAt).toLocaleString("en-GB")}
                      </Badge>
                      {o.items.some((i) => i.stockUnknown) && (
                        <Badge tone="amber">Stock unknown at order</Badge>
                      )}
                    </span>
                  </button>
                  <Link href={`/admin/orders/${encodeURIComponent(o.id)}/print`}
                    target="_blank" rel="noopener" title={`Print bill for ${o.id}`}
                    aria-label={`Print bill for order ${o.id}`}
                    className="no-print mt-1 shrink-0 rounded-full border border-charcoal/20 p-2 text-charcoal/70 hover:border-primary-dark hover:text-primary-dark">
                    <PrinterIcon />
                  </Link>
                </div>
              </div>))}</div>
          )}
          {total > pageSize && (
            <div className="mt-4 flex items-center justify-between gap-3">
              <button className={btnGhost} disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
              <p className="text-sm text-charcoal/65" role="status">
                Page {page} of {pageCount} · {total} orders</p>
              <button className={btnGhost} disabled={page >= pageCount || loading}
                onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          )}
        </Card>
        {selected ? (
          <div className="space-y-6">
            <Card title={`${selected.id} — order detail`}>
              <div className="flex flex-wrap gap-2 mb-4">
                <Badge tone={statusTone(selected.status)}>{ORDER_STATUS_LABELS[selected.status]}</Badge>
                <Badge tone={statusTone(selected.paymentStatus)}>{(selected.paymentMethod ?? "cod").toUpperCase()} {selected.paymentStatus}</Badge>
                <Badge>{formatNpr(selected.totalPaisa)} total</Badge>
                <Badge>{formatOrderAge(selected.createdAt)}</Badge>
              </div>
              <div className="mb-4 flex flex-wrap gap-2 no-print">
                <Link href={`/admin/orders/${encodeURIComponent(selected.id)}/print`}
                  target="_blank" rel="noopener" className={btnGhost}>
                  <PrinterIcon className="mr-1.5 inline h-4 w-4" /> Print bill (A4)
                </Link>
                <Link href={`/admin/orders/${encodeURIComponent(selected.id)}/print?format=thermal`}
                  target="_blank" rel="noopener" className={btnGhost}>
                  <PrinterIcon className="mr-1.5 inline h-4 w-4" /> Rider slip (80mm)
                </Link>
              </div>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div><dt className="text-charcoal/65">Customer</dt><dd className="font-semibold">{selected.customerName} · {selected.phone}</dd></div>
                <div><dt className="text-charcoal/65">Address</dt><dd className="font-semibold">{selected.address}, {selected.locality}, {selected.city}, {selected.district}, {selected.province}</dd></div>
                <div><dt className="text-charcoal/65">Items</dt><dd className="font-semibold">{selected.items.map((i) => `${i.name} ${i.weightGrams}g ×${i.quantity}${i.stockUnknown ? " (stock unknown at order — not deducted)" : ""}`).join(", ")}</dd></div>
                <div><dt className="text-charcoal/65">Delivery charge</dt><dd className="font-semibold">{deliveryChargeLabel(selected)}</dd></div>
              </dl>
              <div className="flex flex-wrap gap-2 mt-5" role="group" aria-label="Change order status">
                {nextOrderStatuses(selected.status).length === 0
                  ? <p className="text-sm text-charcoal/65">{ORDER_STATUS_LABELS[selected.status]} is a final status — no further changes.</p>
                  : nextOrderStatuses(selected.status).map((s) => (
                    <button key={s} disabled={busy}
                      className={s === "cancelled" ? btnGhost : btnPrimary}
                      onClick={() => changeStatus(s)}>
                      {s === "cancelled" ? "Cancel order" : `Mark ${ORDER_STATUS_LABELS[s]}`}</button>
                  ))}
              </div>
              {attempts.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-extrabold mb-2">Payment attempts</h3>
                  <ul className="space-y-2 text-sm">
                    {attempts.map((a: any) => (
                      <li key={a.id} className="rounded-xl border border-line p-3">
                        <span className="font-bold capitalize">{a.gateway}</span>{" "}
                        <Badge tone={a.status === "verified" ? "green" : a.status === "pending" || a.status === "initiated" ? "amber" : "red"}>
                          {a.status === "verified" ? "verified paid" : a.status}</Badge>{" "}
                        {formatNpr(a.amount_paisa)}
                        <span className="block text-xs text-charcoal/65">
                          Our ref {a.our_reference}
                          {a.provider_reference ? ` · provider ref ${a.provider_reference}` : ""}
                          {" · "}{new Date(a.created_at).toLocaleString("en-GB")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-6"><h3 className="font-extrabold mb-3">Timeline</h3><OrderTimeline order={selected} /></div>
            </Card>
            <Invoice order={selected} real printHref={`/admin/orders/${encodeURIComponent(selected.id)}/print`} />
          </div>
        ) : <Card><p className="text-charcoal/65">Select an order.</p></Card>}
      </div>
      )}
    </DashboardShell>
  );
}

export default function AdminOrdersPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Orders"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealAdminOrdersPage /> : <DemoAdminOrdersPage />;
}
