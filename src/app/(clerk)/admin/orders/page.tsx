"use client";
import { useCallback, useEffect, useRef, useState } from "react";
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
                  <div><dt className="text-charcoal/65">Items</dt><dd className="font-semibold">{selected.items.map((i) => `${i.name} ${i.weightGrams} gm ×${i.quantity}`).join(", ")}</dd></div>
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
  const [showArchived, setShowArchived] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [toast, setToast] = useState("");
  const archiveDialogRef = useRef<HTMLDialogElement>(null);
  const [claimMsg, setClaimMsg] = useState("");
  async function issueClaimCode() {
    if (!selected) return; setBusy(true); setClaimMsg("");
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(selected.id)}/claim-code`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not create a claim code.");
      setClaimMsg(`Claim code for ${data.orderId}: ${data.claimCode} — read it to the customer once; it is not stored in plain text.`);
    } catch (e) { setClaimMsg(e instanceof Error ? e.message : "Could not create a claim code."); }
    finally { setBusy(false); }
  }
  async function unlinkOrder() {
    if (!selected) return;
    const reason = window.prompt("Reason for unlinking this order from its account?");
    if (!reason || reason.trim().length < 3) return;
    setBusy(true); setClaimMsg("");
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(selected.id)}/unlink`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not unlink.");
      setClaimMsg(`Order ${data.orderId} unlinked. The customer can claim it again with a new code.`);
      load();
    } catch (e) { setClaimMsg(e instanceof Error ? e.message : "Could not unlink."); }
    finally { setBusy(false); }
  }

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      period, page: String(page), pageSize: String(pageSize), sort: "oldest",
    });
    if (filter === "triage") params.set("status", "pending,confirmed");
    else if (filter !== "all") params.set("status", filter);
    if (search) params.set("search", search);
    if (showArchived) params.set("archived", "1");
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
  }, [filter, period, search, page, showArchived]);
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
        o.items.map((i) => `${i.name} ${i.weightGrams} gm x${i.quantity}`).join("; "),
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
  async function archiveSelected() {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(selected.id)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not remove that order. Try again.");
      setOrders((rows) => rows?.filter((o) => o.id !== selected.id) ?? rows);
      setTotal((t) => Math.max(0, t - 1));
      setSelectedId("");
      setSelectedDetail(null);
      setArchiveOpen(false);
      archiveDialogRef.current?.close();
      setToast("Order removed from the list. It is still in your records.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove that order. Try again.");
    } finally { setBusy(false); }
  }
  return (
    <DashboardShell kind="admin" title="Orders" real>
      {toast && <p role="status" className="mb-4 rounded-2xl border border-line bg-white px-4 py-3 text-sm font-semibold">{toast}</p>}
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
              <label className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={showArchived}
                  onChange={(e) => { setShowArchived(e.target.checked); setPage(1); }} />
                Show archived
              </label>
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
                      {o.archivedAt && <Badge tone="neutral">Archived</Badge>}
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
                <div><dt className="text-charcoal/65">Customer account</dt><dd className="font-semibold">
                  {selected.clerkUserId ? <>Registered · {selected.email || selected.clerkUserId}</> : "Guest order"}
                  {selected.claimedAt && <span className="block text-xs font-normal text-charcoal/65">Claimed by account {selected.clerkUserId} on {new Date(selected.claimedAt).toLocaleString("en-GB")} with a claim code.</span>}
                  {!selected.clerkUserId && <span className="block text-xs font-normal text-charcoal/65">Guest order. The customer can add it to an account with their claim code.</span>}
                </dd></div>
                <div><dt className="text-charcoal/65">Address</dt><dd className="font-semibold">{selected.address}, {selected.locality}, {selected.city}, {selected.district}, {selected.province}</dd></div>
                <div><dt className="text-charcoal/65">Items</dt><dd className="font-semibold">{selected.items.map((i) => `${i.name} ${i.weightGrams} gm ×${i.quantity}${i.stockUnknown ? " (stock unknown at order — not deducted)" : ""}`).join(", ")}</dd></div>
                <div><dt className="text-charcoal/65">Delivery charge</dt><dd className="font-semibold">{deliveryChargeLabel(selected)}</dd></div>
              </dl>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {!selected.clerkUserId && (
                  <button type="button" disabled={busy} onClick={issueClaimCode} className={btnGhost}>Create claim code</button>)}
                {selected.clerkUserId && (
                  <button type="button" disabled={busy} onClick={unlinkOrder} className={btnGhost}>Unlink from account</button>)}
                {claimMsg && <p role="status" className="w-full text-sm font-semibold">{claimMsg}</p>}
              </div>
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
              {selected.status === "cancelled" && !selected.archivedAt && (
                <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                  <button type="button" disabled={busy}
                    onClick={() => { setArchiveOpen(true); archiveDialogRef.current?.showModal(); }}
                    className="inline-flex min-h-11 items-center rounded-full border border-primary-dark px-5 text-sm font-semibold text-primary-dark hover:bg-primary-dark hover:text-white">
                    Remove from list
                  </button>
                  <p className="text-xs text-charcoal/65">
                    The order stays in your records and your totals. It disappears from the working list.
                  </p>
                </div>
              )}
              {selected.archivedAt && (
                <p className="mt-6 border-t border-line pt-4 text-xs text-charcoal/65">
                  Archived {new Date(selected.archivedAt).toLocaleString("en-GB")}
                  {selected.archivedBy ? ` by ${selected.archivedBy}` : ""}. Still in records and totals.
                </p>
              )}
              <dialog ref={archiveDialogRef} aria-labelledby="archive-order-title"
                onClose={() => setArchiveOpen(false)}
                className="w-[min(92vw,28rem)] rounded-[1.75rem] border border-line bg-white p-6 text-charcoal shadow-dialog backdrop:bg-charcoal-deep/40">
                {archiveOpen && selected && (
                  <>
                    <h3 id="archive-order-title" className="text-lg font-extrabold">
                      Remove order {selected.id} for {selected.customerName} from the list?
                    </h3>
                    <p className="mt-2 text-sm text-charcoal/65">
                      It stays in your records and your totals. You can see it again with Show archived.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <button type="button" autoFocus className={btnPrimary}
                        onClick={() => { setArchiveOpen(false); archiveDialogRef.current?.close(); }}>
                        Keep it in the list
                      </button>
                      <button type="button" disabled={busy}
                        className="inline-flex min-h-11 items-center rounded-full border border-primary-dark px-5 text-sm font-semibold text-primary-dark hover:bg-primary-dark hover:text-white"
                        onClick={archiveSelected}>
                        Remove from list
                      </button>
                    </div>
                  </>
                )}
              </dialog>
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
