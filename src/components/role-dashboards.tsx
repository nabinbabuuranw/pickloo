"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge, btnGhost, btnPrimary, Card, Stat } from "./dashboard";
import { Field, inputClass } from "./ui";
import { formatNpr } from "@/lib/money";
import { ORDER_STATUS_LABELS, nextOrderStatuses, type OrderStatus } from "@/lib/order-status";
import { ROLE_LABELS, STAFF_ROLES, type Module } from "@/lib/roles";

/* Real department dashboards (DB mode). Server enforces RBAC on every API;
   these pages only render what the API returns. No demo data. */
/* eslint-disable @typescript-eslint/no-explicit-any */

async function send(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method, headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

function useResource(url: string) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const res = await fetch(url);
    const body = await res.json().catch(() => ({}));
    if (res.ok) { setData(body); setError(""); }
    else setError(body.error ?? "Could not load.");
  }, [url]);
  useEffect(() => { load(); }, [load]);
  return { data, error, load, setError };
}

const MODULE_LINKS: [Module, string, string][] = [
  ["admin", "/admin", "Admin"], ["staff", "/staff", "Staff"],
  ["support", "/support", "Support"], ["inventory", "/inventory", "Inventory"],
  ["delivery", "/delivery-dashboard", "Delivery"], ["finance", "/finance", "Finance"],
];

function DeptShell({ title, module, error, children }: {
  title: string; module: Module; error?: string; children: React.ReactNode;
}) {
  const [me, setMe] = useState<any>(null);
  useEffect(() => {
    fetch("/api/me/role").then((r) => r.json()).then(setMe).catch(() => {});
  }, []);
  return (
    <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-secondary-dark">
            Pickloo {title}
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-charcoal">{title} Dashboard</h1>
          {me?.role && (
            <p className="mt-1 text-sm text-charcoal/60">
              {me.email} · {ROLE_LABELS[me.role as keyof typeof ROLE_LABELS] ?? me.role}
              {me.department ? ` · ${me.department}` : ""}
            </p>
          )}
        </div>
        <nav aria-label="Departments" className="flex flex-wrap gap-2">
          {MODULE_LINKS.filter(([m]) => me?.modules?.includes(m)).map(([m, href, label]) => (
            <Link key={m} href={href}
              className={`rounded-full px-4 py-2 text-sm font-semibold border ${m === module
                ? "bg-charcoal text-white border-charcoal"
                : "border-charcoal/25 bg-white hover:border-primary-dark"}`}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mt-6 space-y-6">
        {me && !me.dbConfigured ? (
          <Card><p className="font-bold text-lg">Database not configured</p>
            <p className="text-charcoal/65 mt-2">This department dashboard needs the real database (DATABASE_URL). No demo data is shown here.</p></Card>
        ) : me && !me.signedIn ? (
          <Card><p className="font-bold text-lg">Sign in required</p>
            <p className="text-charcoal/65 mt-2">Sign in with your staff email, then reload.</p>
            <Link href="/login" className={`${btnPrimary} mt-4`}>Sign in</Link></Card>
        ) : error ? (
          <Card><p className="font-bold text-lg">No access</p>
            <p className="text-charcoal/65 mt-2">{error}</p></Card>
        ) : children}
      </div>
    </main>
  );
}

export function NotificationsPanel() {
  const { data, error, load } = useResource("/api/notifications");
  const list = data?.notifications ?? [];
  return (
    <Card title={`Notifications (${list.filter((n: any) => !n.is_read).length} unread)`}>
      {error ? <p className="text-charcoal/65">{error}</p>
        : !data ? <p className="text-charcoal/65">Loading…</p>
        : list.length === 0 ? <p className="text-charcoal/65">No notifications yet. In-app only — email/SMS notifications need a provider and are not sent yet.</p>
        : (<>
          <button className={`${btnGhost} mb-4`} onClick={async () => {
            await send("PATCH", "/api/notifications", {}); load();
          }}>Mark all read</button>
          <ul className="space-y-3">{list.map((n: any) => (
            <li key={n.id} className={`border rounded-2xl p-4 ${n.is_read ? "border-line" : "border-primary-dark/40 bg-primary-dark/5"}`}>
              <div className="flex gap-2 items-center flex-wrap">
                <p className="font-bold">{n.title}</p>
                {!n.is_read && <Badge tone="red">Unread</Badge>}
                <span className="text-xs text-charcoal/55">{new Date(n.created_at).toLocaleString("en-GB")}</span>
              </div>
              {n.body && <p className="text-sm text-charcoal/70 mt-1">{n.body}</p>}
            </li>))}</ul>
        </>)}
    </Card>
  );
}

function OrderRow({ order, action }: { order: any; action?: React.ReactNode }) {
  return (
    <li className="border border-line rounded-2xl p-4">
      <div className="flex flex-wrap justify-between gap-2">
        <p className="font-bold">{order.id} · {order.customerName}</p>
        <Badge>{ORDER_STATUS_LABELS[order.status as OrderStatus]}</Badge>
      </div>
      <p className="text-sm text-charcoal/65 mt-1">
        {order.phone} · {order.locality}, {order.municipality}, {order.district} · {formatNpr(order.totalPaisa)} COD ({order.paymentStatus})
      </p>
      <p className="text-sm text-charcoal/65">
        {order.items.map((i: any) => `${i.quantity} × ${i.name} ${i.weightGrams}g`).join(", ")}
      </p>
      {action}
    </li>
  );
}

export function StaffDashboard() {
  const { data, error, load, setError } = useResource("/api/staff/orders");
  async function act(body: unknown) {
    try { await send("PATCH", "/api/staff/orders", body); load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
  }
  return (
    <DeptShell title="Staff" module="staff" error={data ? "" : error}>
      {!data ? <Card><p className="text-charcoal/65">Loading…</p></Card> : (<>
        {error && <Card><p className="text-primary-dark font-semibold">{error}</p></Card>}
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Assigned to me" value={String(data.counts.assigned)} />
          <Stat accent="green" label="Unassigned open orders" value={String(data.counts.unassigned)} />
          <Stat accent="charcoal" label="My recorded actions" value={String(data.activity.length)} />
        </div>
        <Card title="My assigned orders">
          {data.mine.length === 0 ? <p className="text-charcoal/65">Nothing assigned yet — claim an order below.</p>
            : <ul className="space-y-3">{data.mine.map((o: any) => (
              <OrderRow key={o.id} order={o} action={
                <div className="mt-3 flex flex-wrap gap-2">
                  {nextOrderStatuses(o.status).map((s) => (
                    <button key={s} className={btnGhost}
                      onClick={() => act({ orderId: o.id, action: "status", status: s })}>
                      Mark {ORDER_STATUS_LABELS[s]}
                    </button>
                  ))}
                </div>} />
            ))}</ul>}
        </Card>
        <Card title="Unassigned orders">
          {data.unassigned.length === 0 ? <p className="text-charcoal/65">No unassigned open orders.</p>
            : <ul className="space-y-3">{data.unassigned.map((o: any) => (
              <OrderRow key={o.id} order={o} action={
                <button className={`${btnPrimary} mt-3`}
                  onClick={() => act({ orderId: o.id, action: "claim" })}>Claim order</button>} />
            ))}</ul>}
        </Card>
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          <NotificationsPanel />
          <Card title="My work history">
            {data.activity.length === 0 ? <p className="text-charcoal/65">No recorded actions yet.</p>
              : <ul className="space-y-2 text-sm">{data.activity.map((a: any) => (
                <li key={a.id} className="flex justify-between gap-3 border-b border-line pb-2">
                  <span><strong>{a.action}</strong> {a.detail}</span>
                  <span className="text-charcoal/55">{new Date(a.created_at).toLocaleString("en-GB")}</span>
                </li>))}</ul>}
          </Card>
        </div>
      </>)}
    </DeptShell>
  );
}

export function SupportDashboard() {
  const { data, error, load, setError } = useResource("/api/support-desk/tickets");
  const [reply, setReply] = useState<Record<string, string>>({});
  const [assign, setAssign] = useState<Record<string, string>>({});
  async function act(fn: () => Promise<unknown>) {
    try { await fn(); load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
  }
  const tickets = data?.tickets ?? [];
  return (
    <DeptShell title="Customer Support" module="support" error={data ? "" : error}>
      {!data ? <Card><p className="text-charcoal/65">Loading…</p></Card> : (<>
        {error && <Card><p className="text-primary-dark font-semibold">{error}</p></Card>}
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Open tickets" value={String(tickets.filter((t: any) => !["resolved","closed"].includes(t.status)).length)} />
          <Stat accent="green" label="Urgent / high" value={String(tickets.filter((t: any) => ["urgent","high"].includes(t.priority) && !["resolved","closed"].includes(t.status)).length)} />
          <Stat accent="charcoal" label="Total tickets" value={String(tickets.length)} />
        </div>
        {tickets.length === 0 ? <Card><p className="text-charcoal/65">No support tickets yet.</p></Card>
          : tickets.map((t: any) => (
            <Card key={t.id} title={`${t.id} — ${t.subject}`}>
              <p className="text-sm text-charcoal/65 capitalize">
                {t.status.replace(/_/g, " ")} · {t.priority} · {t.category}
                {t.orderId ? ` · Order ${t.orderId}` : ""} · {t.customerName} {t.email}
                {t.assignedTo ? ` · Assigned: ${t.assignedTo}` : " · Unassigned"}
              </p>
              <ul className="mt-3 space-y-3">{t.messages.map((m: any, i: number) => (
                <li key={i} className="rounded-2xl px-4 py-3 bg-warm">
                  <p className="text-sm"><strong>{m.author}</strong>{" "}
                    <span className="text-xs text-charcoal/55">{new Date(m.createdAt).toLocaleString("en-GB")}</span></p>
                  <p className="text-sm mt-1 whitespace-pre-wrap">{m.body}</p>
                </li>))}</ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <input aria-label={`Reply to ${t.id}`} className={`${inputClass} flex-1 min-w-56`}
                  placeholder="Reply to customer…" value={reply[t.id] ?? ""}
                  onChange={(e) => setReply({ ...reply, [t.id]: e.target.value })} />
                <button className={btnPrimary} onClick={() => act(async () => {
                  await send("POST", `/api/support-desk/tickets/${t.id}/reply`, { body: reply[t.id] });
                  setReply({ ...reply, [t.id]: "" });
                })}>Reply</button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 items-center">
                <select aria-label="Ticket status" className={inputClass} value={t.status}
                  onChange={(e) => act(() => send("PATCH", `/api/support-desk/tickets/${t.id}`, { status: e.target.value }))}>
                  {["open","assigned","in_progress","waiting_customer","resolved","closed"].map((s) =>
                    <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
                </select>
                <select aria-label="Ticket priority" className={inputClass} value={t.priority}
                  onChange={(e) => act(() => send("PATCH", `/api/support-desk/tickets/${t.id}`, { priority: e.target.value }))}>
                  {["low","normal","high","urgent"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input aria-label="Assign to staff email" className={`${inputClass} w-56`}
                  placeholder="staff@email.com" value={assign[t.id] ?? ""}
                  onChange={(e) => setAssign({ ...assign, [t.id]: e.target.value })} />
                <button className={btnGhost} onClick={() => act(() =>
                  send("PATCH", `/api/support-desk/tickets/${t.id}`, { assignedTo: assign[t.id] ?? "" }))}>
                  Assign</button>
              </div>
            </Card>
          ))}
        <NotificationsPanel />
      </>)}
    </DeptShell>
  );
}

export function InventoryDashboard() {
  const { data, error, load, setError } = useResource("/api/inventory");
  const [form, setForm] = useState<Record<string, { delta: string; reason: string; sku: string }>>({});
  async function adjust(slug: string) {
    const f = form[slug] ?? { delta: "", reason: "", sku: "" };
    try {
      await send("POST", "/api/inventory", {
        slug, delta: Number(f.delta), reason: f.reason, sku: f.sku || undefined });
      setForm({ ...form, [slug]: { delta: "", reason: "", sku: "" } }); load();
    } catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
  }
  return (
    <DeptShell title="Inventory" module="inventory" error={data ? "" : error}>
      {!data ? <Card><p className="text-charcoal/65">Loading…</p></Card> : (<>
        {error && <Card><p className="text-primary-dark font-semibold">{error}</p></Card>}
        <div className="flex flex-wrap gap-3">
          <a className={btnGhost} href="/api/inventory?format=csv">Export inventory CSV</a>
        </div>
        {data.lowStock.length > 0 && (
          <Card title="Low-stock alerts">
            <ul className="space-y-2 text-sm">{data.lowStock.map((p: any) => (
              <li key={p.slug}><strong>{p.name} {p.weight_grams}g</strong> — {p.stock} left</li>))}
            </ul>
          </Card>
        )}
        <Card title="Stock">
          <ul className="space-y-4">{data.products.map((p: any) => {
            const f = form[p.slug] ?? { delta: "", reason: "", sku: p.sku ?? "" };
            const set = (k: string, v: string) => setForm({ ...form, [p.slug]: { ...f, [k]: v } });
            return (
              <li key={p.slug} className="border border-line rounded-2xl p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="font-bold">{p.name} {p.weight_grams}g {p.sku ? `· SKU ${p.sku}` : ""}</p>
                  <Badge tone={p.stock === null ? "amber" : p.stock <= 10 ? "red" : "green"}>
                    {p.stock === null ? "Stock not set" : `${p.stock} in stock`}
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input aria-label="Adjustment quantity" type="number" className={`${inputClass} w-32`}
                    placeholder="+10 / -2" value={f.delta} onChange={(e) => set("delta", e.target.value)} />
                  <input aria-label="Reason" className={`${inputClass} flex-1 min-w-44`}
                    placeholder="Reason (e.g. new batch, damaged)" value={f.reason}
                    onChange={(e) => set("reason", e.target.value)} />
                  <input aria-label="SKU" className={`${inputClass} w-36`}
                    placeholder="SKU" value={f.sku} onChange={(e) => set("sku", e.target.value)} />
                  <button className={btnPrimary} onClick={() => adjust(p.slug)}>Adjust stock</button>
                </div>
              </li>);
          })}</ul>
        </Card>
        <Card title="Stock movement history">
          {data.movements.length === 0 ? <p className="text-charcoal/65">No movements recorded yet.</p>
            : <ul className="space-y-2 text-sm">{data.movements.map((m: any) => (
              <li key={m.id} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2">
                <span>{m.product_slug}: <strong>{m.delta > 0 ? `+${m.delta}` : m.delta}</strong>
                  {m.stock_after !== null ? ` → ${m.stock_after}` : ""} · {m.reason} · {m.actor}</span>
                <span className="text-charcoal/55">{new Date(m.created_at).toLocaleString("en-GB")}</span>
              </li>))}</ul>}
        </Card>
      </>)}
    </DeptShell>
  );
}

export function DeliveryDashboard() {
  const { data, error, load, setError } = useResource("/api/delivery");
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [fail, setFail] = useState<Record<string, string>>({});
  async function act(fn: () => Promise<unknown>) {
    try { await fn(); load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
  }
  const rows = data?.deliveries ?? [];
  return (
    <DeptShell title="Delivery" module="delivery" error={data ? "" : error}>
      {!data ? <Card><p className="text-charcoal/65">Loading…</p></Card> : (<>
        {error && <Card><p className="text-primary-dark font-semibold">{error}</p></Card>}
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Active deliveries" value={String(rows.filter((r: any) => r.order.status !== "delivered").length)} />
          <Stat accent="green" label="Delivered" value={String(rows.filter((r: any) => r.order.status === "delivered").length)} />
          <Stat accent="charcoal" label="Failed records" value={String(data.history.filter((d: any) => d.status === "failed").length)} />
        </div>
        {rows.length === 0 ? <Card><p className="text-charcoal/65">No deliveries yet.</p></Card>
          : <ul className="space-y-3">{rows.map(({ order: o, delivery: d }: any) => (
            <OrderRow key={o.id} order={o} action={<>
              <p className="text-sm text-charcoal/65 mt-2">
                {o.address}, {o.locality}, {o.municipality} ward {o.ward || "—"}, {o.district}, {o.province}
                {o.instructions ? ` · ${o.instructions}` : ""}
                {d ? ` · Delivery: ${d.status.replace(/_/g, " ")}${d.assigned_to ? ` · ${d.assigned_to}` : ""}` : " · Not assigned"}
                {d?.failed_reason ? ` · Failed: ${d.failed_reason}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <input aria-label="Delivery staff email" className={`${inputClass} w-56`}
                  placeholder="delivery@email.com" value={assign[o.id] ?? ""}
                  onChange={(e) => setAssign({ ...assign, [o.id]: e.target.value })} />
                <button className={btnGhost} onClick={() => act(() =>
                  send("POST", "/api/delivery", { orderId: o.id, assignedTo: assign[o.id] }))}>
                  Assign</button>
                {d && ["picked_up","out_for_delivery","delivered"].map((s) => (
                  <button key={s} className={btnGhost} onClick={() => act(() =>
                    send("PATCH", `/api/delivery/${d.id}`, { status: s }))}>
                    {s.replace(/_/g, " ")}</button>
                ))}
              </div>
              {d && o.status !== "delivered" && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <input aria-label="Failed delivery reason" className={`${inputClass} w-64`}
                    placeholder="Failed reason (customer unavailable…)" value={fail[o.id] ?? ""}
                    onChange={(e) => setFail({ ...fail, [o.id]: e.target.value })} />
                  <button className={btnGhost} onClick={() => act(() =>
                    send("PATCH", `/api/delivery/${d.id}`, { status: "failed", failedReason: fail[o.id] }))}>
                    Mark failed</button>
                </div>
              )}
            </>} />
          ))}</ul>}
        <NotificationsPanel />
      </>)}
    </DeptShell>
  );
}

export function FinanceDashboard() {
  const { data, error, load, setError } = useResource("/api/finance");
  const [expense, setExpense] = useState({ title: "", category: "General", amountNpr: "", spentOn: "", note: "" });
  const [refund, setRefund] = useState<Record<string, { amount: string; reason: string }>>({});
  async function act(fn: () => Promise<unknown>) {
    try { await fn(); load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
  }
  async function addExpense(e: FormEvent) {
    e.preventDefault();
    await act(() => send("POST", "/api/finance/expenses", {
      title: expense.title, category: expense.category,
      amountPaisa: Math.round(Number(expense.amountNpr) * 100),
      spentOn: expense.spentOn || undefined, note: expense.note }));
    setExpense({ title: "", category: "General", amountNpr: "", spentOn: "", note: "" });
  }
  const s = data?.summary;
  return (
    <DeptShell title="Finance" module="finance" error={data ? "" : error}>
      {!data ? <Card><p className="text-charcoal/65">Loading…</p></Card> : (<>
        {error && <Card><p className="text-primary-dark font-semibold">{error}</p></Card>}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Stat label="COD collected" value={formatNpr(s.collectedPaisa)} />
          <Stat accent="green" label="Pending COD" value={formatNpr(s.pendingCodPaisa)} />
          <Stat accent="charcoal" label="Refunds" value={formatNpr(s.refundedPaisa)} />
          <Stat label="Expenses" value={formatNpr(s.expensesPaisa)} />
          <Stat accent="green" label="Net (collected − refunds − expenses)" value={formatNpr(s.netPaisa)} />
        </div>
        <div className="flex flex-wrap gap-3">
          <a className={btnGhost} href="/api/finance?export=orders">Export orders CSV</a>
          <a className={btnGhost} href="/api/finance?export=expenses">Export expenses CSV</a>
        </div>
        <Card title="Orders & COD reconciliation">
          {data.orders.length === 0 ? <p className="text-charcoal/65">No orders yet.</p>
            : <ul className="space-y-3">{data.orders.map((o: any) => {
              const r = refund[o.id] ?? { amount: "", reason: "" };
              return (
                <li key={o.id} className="border border-line rounded-2xl p-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-bold">{o.id} · {o.customer_name}</p>
                    <span className="text-sm">{formatNpr(o.total_paisa)} · {o.payment_status} · {o.status}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {o.payment_status !== "collected" && o.status !== "cancelled" && (
                      <button className={btnPrimary} onClick={() => act(() =>
                        send("POST", "/api/finance/cod-collect", { orderId: o.id }))}>
                        Mark COD collected</button>
                    )}
                    <input aria-label="Refund amount NPR" type="number" className={`${inputClass} w-32`}
                      placeholder="Refund Rs." value={r.amount}
                      onChange={(e) => setRefund({ ...refund, [o.id]: { ...r, amount: e.target.value } })} />
                    <input aria-label="Refund reason" className={`${inputClass} w-52`}
                      placeholder="Refund reason" value={r.reason}
                      onChange={(e) => setRefund({ ...refund, [o.id]: { ...r, reason: e.target.value } })} />
                    <button className={btnGhost} onClick={() => act(() =>
                      send("POST", "/api/finance/refunds", {
                        orderId: o.id,
                        amountPaisa: Math.round(Number(r.amount) * 100),
                        reason: r.reason }))}>Record refund</button>
                  </div>
                </li>);
            })}</ul>}
        </Card>
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          <Card title="Add expense">
            <form onSubmit={addExpense} className="space-y-4">
              <Field label="Title" htmlFor="exp-title"><input id="exp-title" className={inputClass}
                value={expense.title} onChange={(e) => setExpense({ ...expense, title: e.target.value })} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category" htmlFor="exp-cat"><input id="exp-cat" className={inputClass}
                  value={expense.category} onChange={(e) => setExpense({ ...expense, category: e.target.value })} /></Field>
                <Field label="Amount (Rs.)" htmlFor="exp-amt"><input id="exp-amt" type="number" className={inputClass}
                  value={expense.amountNpr} onChange={(e) => setExpense({ ...expense, amountNpr: e.target.value })} /></Field>
              </div>
              <Field label="Date" htmlFor="exp-date"><input id="exp-date" type="date" className={inputClass}
                value={expense.spentOn} onChange={(e) => setExpense({ ...expense, spentOn: e.target.value })} /></Field>
              <Field label="Note" htmlFor="exp-note"><input id="exp-note" className={inputClass}
                value={expense.note} onChange={(e) => setExpense({ ...expense, note: e.target.value })} /></Field>
              <button className={btnPrimary} type="submit">Add expense</button>
            </form>
          </Card>
          <Card title="Expenses">
            {data.expenses.length === 0 ? <p className="text-charcoal/65">No expenses recorded.</p>
              : <ul className="space-y-2 text-sm">{data.expenses.map((x: any) => (
                <li key={x.id} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2">
                  <span><strong>{x.title}</strong> · {x.category} · {new Date(x.spent_on).toLocaleDateString("en-GB")}</span>
                  <span className="flex gap-2 items-center">{formatNpr(x.amount_paisa)}
                    <button className="text-primary-dark font-semibold" onClick={() => act(() =>
                      send("DELETE", `/api/finance/expenses/${x.id}`))}>Delete</button></span>
                </li>))}</ul>}
          </Card>
        </div>
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          <Card title="Payment records">
            {data.payments.length === 0 ? <p className="text-charcoal/65">No payments recorded yet.</p>
              : <ul className="space-y-2 text-sm">{data.payments.map((p: any) => (
                <li key={p.id} className="flex justify-between border-b border-line pb-2">
                  <span>{p.order_id} · {p.method.toUpperCase()} · {p.status}</span>
                  <span>{formatNpr(p.amount_paisa)}</span></li>))}</ul>}
          </Card>
          <Card title="Refunds">
            {data.refunds.length === 0 ? <p className="text-charcoal/65">No refunds recorded.</p>
              : <ul className="space-y-2 text-sm">{data.refunds.map((r: any) => (
                <li key={r.id} className="flex justify-between border-b border-line pb-2">
                  <span>{r.order_id} · {r.reason}</span>
                  <span>{formatNpr(r.amount_paisa)}</span></li>))}</ul>}
          </Card>
        </div>
      </>)}
    </DeptShell>
  );
}

export function RealStaffAdminPage() {
  const { data, error, load, setError } = useResource("/api/admin/staff");
  const [form, setForm] = useState({ email: "", role: "staff", department: "" });
  async function act(fn: () => Promise<unknown>) {
    try { await fn(); load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
  }
  return (
    <div className="space-y-6">
      {error && <Card><p className="text-primary-dark font-semibold">{error}</p></Card>}
      <Card title="Add staff (by email — they sign in via Clerk with this email)">
        <form className="flex flex-wrap gap-2" onSubmit={(e) => {
          e.preventDefault();
          act(async () => {
            await send("POST", "/api/admin/staff", form);
            setForm({ email: "", role: "staff", department: "" });
          });
        }}>
          <input aria-label="Staff email" type="email" className={`${inputClass} w-64`}
            placeholder="staff@email.com" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <select aria-label="Role" className={inputClass} value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}>
            {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
          <input aria-label="Department" className={`${inputClass} w-44`}
            placeholder="Department" value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })} />
          <button className={btnPrimary} type="submit">Add / assign role</button>
        </form>
        <p className="text-sm text-charcoal/60 mt-3">
          Dashboards: <Link className="font-semibold text-primary-dark" href="/staff">/staff</Link>{" "}
          <Link className="font-semibold text-primary-dark" href="/support">/support</Link>{" "}
          <Link className="font-semibold text-primary-dark" href="/inventory">/inventory</Link>{" "}
          <Link className="font-semibold text-primary-dark" href="/delivery-dashboard">/delivery-dashboard</Link>{" "}
          <Link className="font-semibold text-primary-dark" href="/finance">/finance</Link>
        </p>
      </Card>
      <Card title="Staff & roles">
        {!data ? <p className="text-charcoal/65">Loading…</p>
          : data.staff.length === 0
            ? <p className="text-charcoal/65">No staff assigned yet. Owner emails in ADMIN_EMAILS are Super Admin automatically.</p>
            : <ul className="space-y-3">{data.staff.map((s: any) => (
              <li key={s.email} className="border border-line rounded-2xl p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="font-bold">{s.email}</p>
                  <Badge tone={s.is_active ? "green" : "amber"}>{s.is_active ? "Active" : "Inactive"}</Badge>
                </div>
                <p className="text-sm text-charcoal/65 mt-1">
                  {ROLE_LABELS[s.role as keyof typeof ROLE_LABELS] ?? s.role}
                  {s.department ? ` · ${s.department}` : ""} · added by {s.created_by || "—"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <select aria-label={`Role for ${s.email}`} className={inputClass} value={s.role}
                    onChange={(e) => act(() => send("PATCH",
                      `/api/admin/staff/${encodeURIComponent(s.email)}`, { role: e.target.value }))}>
                    {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                  </select>
                  <button className={btnGhost} onClick={() => act(() => send("PATCH",
                    `/api/admin/staff/${encodeURIComponent(s.email)}`, { isActive: !s.is_active }))}>
                    {s.is_active ? "Deactivate" : "Reactivate"}</button>
                </div>
              </li>))}</ul>}
      </Card>
    </div>
  );
}
