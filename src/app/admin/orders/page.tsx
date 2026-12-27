"use client";
import { useEffect, useState } from "react";
import { useBackend } from "@/components/use-backend";
import type { RealOrder } from "@/lib/orders-shared";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Invoice, OrderRow, OrderTimeline, statusTone } from "@/components/order-ui";
import { inputClass } from "@/components/ui";
import { formatNpr } from "@/lib/money";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, can, nextOrderStatuses, transitionOrder, withAudit, type OrderStatus } from "@/lib/demo-db";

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
                  <div><dt className="text-charcoal/55">Customer (demo)</dt><dd className="font-semibold">{selected.customerName} · {selected.phone}</dd></div>
                  <div><dt className="text-charcoal/55">Address</dt><dd className="font-semibold">{selected.address}, {selected.locality}, {selected.city}, {selected.district}, {selected.province}</dd></div>
                  <div><dt className="text-charcoal/55">Items</dt><dd className="font-semibold">{selected.items.map((i) => `${i.name} ${i.weightGrams}g ×${i.quantity}`).join(", ")}</dd></div>
                  <div><dt className="text-charcoal/55">Delivery charge</dt><dd className="font-semibold">{selected.deliveryPaisa === null ? "To be confirmed" : formatNpr(selected.deliveryPaisa)}</dd></div>
                </dl>
                {!canWrite && <p className="text-sm text-charcoal/65 mt-4">Demo role “{role}” can read orders but not change them (needs orders:write).</p>}
                <div className="flex flex-wrap gap-2 mt-5" role="group" aria-label="Change demo order status">
                  {nextOrderStatuses(selected.status).length === 0
                    ? <p className="text-sm text-charcoal/60">{ORDER_STATUS_LABELS[selected.status]} is a final status — no further changes.</p>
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
                    ? <p className="text-sm text-charcoal/60">No internal notes.</p>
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
  const [orders, setOrders] = useState<RealOrder[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    const res = await fetch("/api/admin/orders");
    const data = await res.json().catch(() => ({}));
    if (res.ok) setOrders(data.orders);
    else setError(data.error ?? "Could not load orders.");
  }
  useEffect(() => { load(); }, []);
  const visible = (orders ?? []).filter((o) =>
    (filter === "all" || o.status === filter) &&
    (o.id + o.customerName + o.phone).toLowerCase().includes(query.toLowerCase()));
  const selected = (orders ?? []).find((o) => o.id === selectedId) ?? visible[0];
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
      setOrders((prev) => (prev ?? []).map((o) => o.id === data.order.id ? data.order : o));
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
        <Card title={`Orders (${visible.length})`}>
          <div className="grid gap-3 sm:grid-cols-2 mb-4">
            <label className="text-sm font-semibold">Status
              <select aria-label="Filter by status" className={`${inputClass} mt-1.5`} value={filter}
                onChange={(e) => setFilter(e.target.value)}>
                <option value="all">All</option>
                {ORDER_STATUSES.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>)}
              </select></label>
            <label className="text-sm font-semibold">Search
              <input aria-label="Search orders" className={`${inputClass} mt-1.5`} placeholder="PKL-123456, name, phone"
                value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          </div>
          <div className="mb-4"><button className={btnGhost} onClick={exportCsv} disabled={visible.length === 0}>Export CSV ({visible.length})</button></div>
          {error && <p role="alert" className="text-primary-dark mb-3">{error}</p>}
          {orders === null ? <p className="text-charcoal/65 py-6 text-center">Loading…</p>
            : visible.length === 0 ? <p className="text-charcoal/65 py-6 text-center">No orders match.</p> : (
            <div className="space-y-3">{visible.map((o) => (
              <button key={o.id} type="button" onClick={() => setSelectedId(o.id)}
                className={`block w-full text-left rounded-2xl focus-visible:outline-2 focus-visible:outline-primary-dark ${selected?.id === o.id ? "ring-2 ring-primary-dark" : ""}`}
                aria-pressed={selected?.id === o.id}>
                <OrderRow order={o} href="/admin/orders" />
              </button>))}</div>
          )}
        </Card>
        {selected ? (
          <div className="space-y-6">
            <Card title={`${selected.id} — order detail`}>
              <div className="flex flex-wrap gap-2 mb-4">
                <Badge tone={statusTone(selected.status)}>{ORDER_STATUS_LABELS[selected.status]}</Badge>
                <Badge tone={statusTone(selected.paymentStatus)}>COD {selected.paymentStatus}</Badge>
                <Badge>{formatNpr(selected.totalPaisa)} total</Badge>
              </div>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div><dt className="text-charcoal/55">Customer</dt><dd className="font-semibold">{selected.customerName} · {selected.phone}</dd></div>
                <div><dt className="text-charcoal/55">Address</dt><dd className="font-semibold">{selected.address}, {selected.locality}, {selected.city}, {selected.district}, {selected.province}</dd></div>
                <div><dt className="text-charcoal/55">Items</dt><dd className="font-semibold">{selected.items.map((i) => `${i.name} ${i.weightGrams}g ×${i.quantity}`).join(", ")}</dd></div>
                <div><dt className="text-charcoal/55">Delivery charge</dt><dd className="font-semibold">Confirmed by phone</dd></div>
              </dl>
              <div className="flex flex-wrap gap-2 mt-5" role="group" aria-label="Change order status">
                {nextOrderStatuses(selected.status).length === 0
                  ? <p className="text-sm text-charcoal/60">{ORDER_STATUS_LABELS[selected.status]} is a final status — no further changes.</p>
                  : nextOrderStatuses(selected.status).map((s) => (
                    <button key={s} disabled={busy}
                      className={s === "cancelled" ? btnGhost : btnPrimary}
                      onClick={() => changeStatus(s)}>
                      {s === "cancelled" ? "Cancel order" : `Mark ${ORDER_STATUS_LABELS[s]}`}</button>
                  ))}
              </div>
              <div className="mt-6"><h3 className="font-extrabold mb-3">Timeline</h3><OrderTimeline order={selected} /></div>
            </Card>
            <Invoice order={selected} real />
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
    return <DashboardShell kind="admin" title="Orders"><Card><p className="text-charcoal/65">Loading…</p></Card></DashboardShell>;
  return backend.dbConfigured ? <RealAdminOrdersPage /> : <DemoAdminOrdersPage />;
}
