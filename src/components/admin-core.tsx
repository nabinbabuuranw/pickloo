"use client";

/**
 * Zip-core admin surfaces rebuilt in the existing design system:
 * dashboard (real stats), delivery zones CRUD, support tickets
 * inbox + detail. Data via /api/admin/* and /api/support-desk/*
 * (server-side Clerk + role gates; UI never grants access).
 */
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, Stat } from "./dashboard";
import { Field, inputClass } from "./ui";
import { formatNpr } from "@/lib/money";
import { NEPAL_PROVINCE_DISTRICTS, NEPAL_PROVINCES_LIST } from "@/lib/nepal-districts";
import type { DbDeliveryZone } from "@/lib/delivery";
import { periodLabel, type PeriodId } from "@/lib/periods";
import { PeriodToggle } from "./period-toggle";
import { LiveBadge, useLivePoll } from "./live-refresh";
import { PanelSkeleton } from "@/components/delayed-skeleton";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function fetchJson(url: string) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Could not load.");
  return body;
}
async function sendJson(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method, headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}
function Shell({ title, error, children }: {
  title: string; error: string; children: React.ReactNode;
}) {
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
      ) : children}
    </DashboardShell>
  );
}

/* ---------------- Dashboard ---------------- */

export function RealDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState<PeriodId>("today");
  const loadDashboard = useCallback(() => {
    fetchJson(`/api/admin/dashboard?period=${period}`)
      .then((b) => { setData(b.dashboard); setError(""); })
      .catch((e) => setError(e.message));
  }, [period]);
  useEffect(loadDashboard, [loadDashboard]);
  const lastUpdated = useLivePoll(loadDashboard, 7000);
  const periodStats = data?.period ?? data?.today;
  const periodName = periodLabel(period).toLowerCase();
  const maxWeek = Math.max(1, ...(data?.week ?? []).map((d: any) => d.valuePaisa));
  return (
    <Shell title="Dashboard" error={error}>
      {!data ? <Card><PanelSkeleton /></Card> : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><PeriodToggle value={period} onChange={setPeriod} label="Dashboard period" /><LiveBadge lastUpdated={lastUpdated} /></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Stat label={`Orders ${periodName}`} value={String(periodStats.orders)}
              hint="Nepal time, excl. cancelled" />
            <Stat accent="green" label={`Value ${periodName}`} value={formatNpr(periodStats.valuePaisa)}
              hint="COD to collect" />
            <Stat label="Waiting to confirm" value={String(data.pending)}
              hint={data.pending > 0 ? "Call these customers" : "Nothing waiting"} />
            <Stat accent="charcoal" label="Open orders" value={String(data.openOrders)}
              hint="Not delivered yet" />
            <Stat accent="green" label="Open tickets" value={String(data.openTickets)}
              hint={data.openTickets > 0 ? "Customers waiting" : "Nothing waiting"} />
          </div>
          {data.pending > 0 && (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-bold">
                  {data.pending} order{data.pending === 1 ? "" : "s"} need a confirmation call
                </p>
                <Link href="/admin/orders" className={btnPrimary}>Open orders</Link>
              </div>
            </Card>
          )}
          <Card title="Order value — last 7 days">
            <div className="grid grid-cols-7 items-end gap-2" role="img"
              aria-label={`7 day order value total ${formatNpr(data.week.reduce((s: number, d: any) => s + d.valuePaisa, 0))}`}>
              {data.week.map((d: any) => (
                <div key={d.date} className="text-center">
                  <p className="text-[11px] font-semibold text-charcoal/65">
                    {d.valuePaisa ? formatNpr(d.valuePaisa) : "—"}
                  </p>
                  <div className="mx-auto mt-1 w-full max-w-10 rounded-t-lg bg-primary/85"
                    style={{ height: `${Math.max(4, (d.valuePaisa / maxWeek) * 96)}px` }} />
                  <p className="mt-1 text-xs font-bold">{d.label}</p>
                  <p className="text-[11px] text-charcoal/65">{d.orders} order{d.orders === 1 ? "" : "s"}</p>
                </div>
              ))}
            </div>
          </Card>
          {data.checkoutFunnel && (
            <Card title="Checkout funnel, last 7 days">
              <ul className="space-y-1 text-sm">
                <li className="flex justify-between"><span>Reached the sign-in step</span><strong>{data.checkoutFunnel.reached}</strong></li>
                <li className="flex justify-between"><span>Signed in</span><strong>{data.checkoutFunnel.signedIn}{data.checkoutFunnel.reached ? ` (${Math.round(100 * data.checkoutFunnel.signedIn / data.checkoutFunnel.reached)}%)` : ""}</strong></li>
                <li className="flex justify-between"><span>Order placed</span><strong>{data.checkoutFunnel.placed}{data.checkoutFunnel.reached ? ` (${Math.round(100 * data.checkoutFunnel.placed / data.checkoutFunnel.reached)}% of ${data.checkoutFunnel.reached})` : ""}</strong></li>
                <li className="flex justify-between"><span>Lost at sign-in</span><strong>{data.checkoutFunnel.lost}</strong></li>
                <li className="flex justify-between"><span>Average basket, completed</span><strong>{formatNpr(data.checkoutFunnel.avgCompletedPaisa)}</strong></li>
                <li className="flex justify-between"><span>Average basket, lost</span><strong>{formatNpr(data.checkoutFunnel.avgLostPaisa)}</strong></li>
              </ul>
            </Card>
          )}
          <div className="grid gap-6 xl:grid-cols-3 items-start">
            <Card title="Latest orders" className="xl:col-span-2">
              {data.recentOrders.length === 0 ? (
                <p className="text-charcoal/65">
                  No orders yet — they appear here immediately.{" "}
                  <Link href="/admin/launch-readiness" className="font-semibold text-primary-dark underline">
                    Check what is still unset
                  </Link>
                </p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {data.recentOrders.map((o: any) => (
                    <li key={o.id} className="flex flex-wrap items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <Link href="/admin/orders" className="font-bold text-primary-dark underline">{o.id}</Link>
                        <p className="truncate text-charcoal/65">{o.customerName} · {o.district}</p>
                      </div>
                      <span className="font-semibold">{formatNpr(o.totalPaisa)}</span>
                      <Badge tone={o.status === "pending" ? "amber" : o.status === "delivered" ? "green" : "neutral"}>
                        {o.status.replace(/_/g, " ")}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <div className="space-y-6">
              <Card title={`Low stock (${data.lowStockCount ?? data.lowStock.length})`}>
                {data.untrackedStock.length > 0 && (
                  <p className="text-sm text-charcoal/70">
                    Stock not tracked for {data.untrackedStock.map((p: any) => `${p.weightGrams} gm`).join(", ")} —
                    orders cannot be refused when you run out.
                  </p>
                )}
                {data.lowStock.length === 0 ? (
                  <p className="mt-2 text-sm text-charcoal/65">No tracked product is low.</p>
                ) : (
                  <ul className="mt-2 space-y-2 text-sm">
                    {data.lowStock.map((p: any) => (
                      <li key={p.slug} className="flex justify-between gap-3">
                        <span>{p.name} {p.weightGrams} gm</span>
                        <Badge tone={p.stock === 0 ? "red" : "amber"}>
                          {p.stock === 0 ? "Out of stock" : `${p.stock} left`}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
                <Link href="/admin/inventory" className="mt-3 inline-block text-sm font-semibold text-primary-dark underline">
                  Open inventory — restock and adjust
                </Link>
              </Card>
              <Card title="Launch readiness">
                {data.readiness ? (
                  <>
                    <p className="text-sm text-charcoal/70">
                      {data.readiness.counts.done}/{data.readiness.counts.total} done ·{" "}
                      {data.readiness.counts.notDone} not done ·{" "}
                      {data.readiness.counts.ownerConfirm} owner to confirm
                    </p>
                    {data.readiness.open.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-charcoal/70">
                        {data.readiness.open.map((label: string) => <li key={label}>{label}</li>)}
                      </ul>
                    )}
                  </>
                ) : <p className="text-sm text-charcoal/65">Readiness unavailable.</p>}
                <Link href="/admin/launch-readiness" className="mt-3 inline-block text-sm font-semibold text-primary-dark underline">
                  Open the checklist
                </Link>
              </Card>
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
}

/* ---------------- Delivery zones ---------------- */

interface ZoneForm {
  id: number | null; name: string; areas: string; districts: string[];
  feeNpr: string; freeAboveNpr: string; isActive: boolean; sortOrder: string;
}
const emptyZone: ZoneForm = {
  id: null, name: "", areas: "", districts: [], feeNpr: "",
  freeAboveNpr: "", isActive: false, sortOrder: "0",
};

export function RealZonesPage({ embedded = false }: { embedded?: boolean } = {}) {
  const [zones, setZones] = useState<DbDeliveryZone[] | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState<ZoneForm>(emptyZone);
  const load = useCallback(() => {
    fetchJson("/api/admin/zones")
      .then((b) => setZones(b.zones))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  function edit(z: DbDeliveryZone) {
    setForm({
      id: z.id, name: z.name, areas: z.areas, districts: z.districts,
      feeNpr: z.feePaisa === null ? "" : String(z.feePaisa / 100),
      freeAboveNpr: z.freeAbovePaisa === null ? "" : String(z.freeAbovePaisa / 100),
      isActive: z.isActive, sortOrder: String(z.sortOrder),
    });
    setMsg("");
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = {
      name: form.name, areas: form.areas, districts: form.districts,
      feePaisa: form.feeNpr.trim() === "" ? null : Math.round(Number(form.feeNpr) * 100),
      freeAbovePaisa: form.freeAboveNpr.trim() === "" ? null
        : Math.round(Number(form.freeAboveNpr) * 100),
      isActive: form.isActive, sortOrder: Number(form.sortOrder || 0),
    };
    try {
      if (form.id === null) await sendJson("POST", "/api/admin/zones", body);
      else await sendJson("PATCH", `/api/admin/zones/${form.id}`, body);
      setMsg("Saved. Zones are grouping only — set per-area fees in Shipping.");
      setForm(emptyZone);
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not save zone.");
    }
  }
  const toggleDistrict = (d: string) =>
    setForm((f) => ({
      ...f,
      districts: f.districts.includes(d)
        ? f.districts.filter((x) => x !== d) : [...f.districts, d],
    }));

  const inner = (
      <div className="space-y-6">
        <Card title="How zones work">
          <p className="text-sm text-charcoal/70">
            Zones are now an optional grouping label only. Per-location delivery
            areas in <strong>Shipping</strong> are the pricing source: each
            district + area has its own fee, free-delivery threshold, minimum
            order, ETA and COD flag. Existing zone fees were copied into areas
            once; changing a zone fee here no longer changes checkout pricing.
          </p>
        </Card>
        <Card title="Zones">
          {zones === null ? <PanelSkeleton />
            : zones.length === 0 ? (
              <p className="text-charcoal/65">No zones yet. Create the first one below.</p>
            ) : (
              <ul className="divide-y divide-line">
                {zones.map((z) => (
                  <li key={z.id} className="flex flex-wrap items-center gap-3 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{z.name}{" "}
                        <Badge tone={z.isActive ? "green" : "neutral"}>
                          {z.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </p>
                      <p className="text-sm text-charcoal/65">
                        {z.districts.length ? z.districts.join(", ") : "No districts"}
                        {" · "}{z.feePaisa === null ? "fee by phone" : formatNpr(z.feePaisa)}
                        {z.freeAbovePaisa !== null && ` · free over ${formatNpr(z.freeAbovePaisa)}`}
                        {z.areas && ` · ${z.areas}`}
                      </p>
                    </div>
                    <button className={btnGhost} onClick={() => edit(z)}>Edit</button>
                    <button className={btnGhost}
                      onClick={() => {
                        if (window.confirm(`Delete zone "${z.name}"?`))
                          sendJson("DELETE", `/api/admin/zones/${z.id}`).then(load)
                            .catch((e) => setMsg(e.message));
                      }}>Delete</button>
                  </li>
                ))}
              </ul>
            )}
        </Card>
        <Card title={form.id === null ? "Create zone" : `Edit zone — ${form.name}`}>
          <form onSubmit={submit} className="space-y-5" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Zone name" htmlFor="z-name">
                <input id="z-name" className={inputClass} value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Sunsari local" />
              </Field>
              <Field label="Areas note (shown in admin)" htmlFor="z-areas">
                <input id="z-areas" className={inputClass} value={form.areas}
                  onChange={(e) => setForm({ ...form, areas: e.target.value })}
                  placeholder="e.g. Inaruwa, Itahari, Dharan" />
              </Field>
              <Field label="Delivery fee (NPR, blank = confirmed by phone)" htmlFor="z-fee">
                <input id="z-fee" type="number" min="0" className={inputClass} value={form.feeNpr}
                  onChange={(e) => setForm({ ...form, feeNpr: e.target.value })} />
              </Field>
              <Field label="Free delivery over subtotal (NPR, blank = never)" htmlFor="z-free">
                <input id="z-free" type="number" min="0" className={inputClass} value={form.freeAboveNpr}
                  onChange={(e) => setForm({ ...form, freeAboveNpr: e.target.value })} />
              </Field>
              <Field label="Sort order (lower checked first)" htmlFor="z-sort">
                <input id="z-sort" type="number" className={inputClass} value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
              </Field>
              <label className="flex min-h-11 items-center gap-3 self-end text-sm font-semibold">
                <input type="checkbox" className="h-5 w-5 accent-primary-dark"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                Accept orders in this zone (active)
              </label>
            </div>
            <fieldset>
              <legend className="text-sm font-semibold">
                Districts covered ({form.districts.length} selected)
              </legend>
              <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {NEPAL_PROVINCES_LIST.map((province) => (
                  <div key={province} className="rounded-2xl border border-line p-4">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-charcoal/65">
                      {province}
                    </p>
                    <div className="grid gap-1.5">
                      {NEPAL_PROVINCE_DISTRICTS[province].map((d) => (
                        <label key={d} className="flex items-center gap-2 text-sm">
                          <input type="checkbox" className="h-4 w-4 accent-primary-dark"
                            checked={form.districts.includes(d)}
                            onChange={() => toggleDistrict(d)} />
                          {d}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </fieldset>
            {msg && <p role="status" className="text-sm font-semibold text-primary-dark">{msg}</p>}
            <div className="flex flex-wrap gap-3">
              <button type="submit" className={btnPrimary}>
                {form.id === null ? "Create zone" : "Save zone"}
              </button>
              {form.id !== null && (
                <button type="button" className={btnGhost} onClick={() => setForm(emptyZone)}>
                  Cancel edit
                </button>
              )}
            </div>
          </form>
        </Card>
      </div>
  );
  return embedded ? inner : (
    <Shell title="Delivery Zones" error={zones === null ? error : ""}>
      {inner}
    </Shell>
  );
}

/* ---------------- Tickets ---------------- */

const TICKET_STATUSES = ["open", "assigned", "in_progress",
  "waiting_customer", "resolved", "closed"] as const;

export function RealTicketsPage() {
  const [tickets, setTickets] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  useEffect(() => {
    fetchJson("/api/support-desk/tickets")
      .then((b) => setTickets(b.tickets))
      .catch((e) => setError(e.message));
  }, []);
  const shown = (tickets ?? []).filter((t) =>
    (filter === "all" || t.status === filter) &&
    (`${t.id} ${t.subject} ${t.customerName} ${t.email}`.toLowerCase()
      .includes(search.trim().toLowerCase())));
  return (
    <Shell title="Support Tickets" error={tickets === null ? error : ""}>
      <Card title="Ticket inbox">
        {tickets === null ? <PanelSkeleton /> : (
          <>
            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold">Status
                <select aria-label="Filter by status" className={`${inputClass} mt-1.5`}
                  value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="all">All tickets</option>
                  {TICKET_STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold">Search
                <input aria-label="Search tickets" className={`${inputClass} mt-1.5`}
                  value={search} onChange={(e) => setSearch(e.target.value)}
                  placeholder="ID, subject, name, email" />
              </label>
            </div>
            {shown.length === 0 ? (
              <p className="text-charcoal/65">No tickets in this view.</p>
            ) : (
              <ul className="divide-y divide-line">
                {shown.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/admin/tickets/${encodeURIComponent(t.id)}`}
                        className="font-bold text-primary-dark underline">
                        {t.id} — {t.subject}
                      </Link>
                      <p className="truncate text-sm text-charcoal/65">
                        {t.customerName} · {t.email} · {t.category}
                        {t.orderId ? ` · order ${t.orderId}` : ""}
                        {t.assignedTo ? ` · assigned ${t.assignedTo}` : " · unassigned"}
                      </p>
                    </div>
                    <Badge tone={t.status === "open" ? "amber"
                      : ["resolved", "closed"].includes(t.status) ? "green" : "neutral"}>
                      {t.status.replace(/_/g, " ")}
                    </Badge>
                    <Badge tone={["high", "urgent"].includes(t.priority) ? "red" : "neutral"}>
                      {t.priority}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-sm text-charcoal/65">
              Contact messages and newsletter subscribers live in{" "}
              <Link href="/admin/support" className="font-semibold text-primary-dark underline">Support</Link>.
            </p>
          </>
        )}
      </Card>
    </Shell>
  );
}

export function RealTicketDetailPage({ id }: { id: string }) {
  const [ticket, setTicket] = useState<any>(null);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(() => {
    fetchJson(`/api/support-desk/tickets/${encodeURIComponent(id)}`)
      .then((b) => setTicket(b.ticket))
      .catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  async function patch(body: unknown, done: string) {
    try {
      await sendJson("PATCH", `/api/support-desk/tickets/${encodeURIComponent(id)}`, body);
      setMsg(done);
      load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Update failed"); }
  }
  return (
    <Shell title={`Ticket ${id}`} error={ticket === null ? error : ""}>
      {!ticket ? <Card><PanelSkeleton /></Card> : (
        <div className="space-y-6">
          <Card title={`${ticket.id} — ${ticket.subject}`}>
            <p className="text-sm text-charcoal/65">
              {ticket.customerName} · {ticket.email} · {ticket.category}
              {ticket.orderId ? ` · order ${ticket.orderId}` : ""} · opened{" "}
              {new Date(ticket.createdAt).toLocaleString("en-GB")}
            </p>
            <div className="mt-4 space-y-3">
              {ticket.messages.map((m: any, i: number) => (
                <article key={i} className="rounded-2xl border border-line bg-warm/60 p-4">
                  <p className="text-sm font-bold">{m.author}{" "}
                    <span className="font-normal text-charcoal/65">
                      · {new Date(m.createdAt).toLocaleString("en-GB")}
                    </span>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{m.body}</p>
                </article>
              ))}
            </div>
          </Card>
          <Card title="Manage ticket">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="text-sm font-semibold">Status
                <select aria-label="Ticket status" className={`${inputClass} mt-1.5`}
                  value={ticket.status}
                  onChange={(e) => patch({ status: e.target.value }, "Status updated.")}>
                  {TICKET_STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold">Priority
                <select aria-label="Ticket priority" className={`${inputClass} mt-1.5`}
                  value={ticket.priority}
                  onChange={(e) => patch({ priority: e.target.value }, "Priority updated.")}>
                  {["low", "normal", "high", "urgent"].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold">Assign to (staff email)
                <input aria-label="Assign to staff email" className={`${inputClass} mt-1.5`}
                  defaultValue={ticket.assignedTo ?? ""} placeholder="staff@example.com"
                  onBlur={(e) => {
                    if (e.target.value.trim() !== (ticket.assignedTo ?? ""))
                      patch({ assignedTo: e.target.value.trim() }, "Assignment updated.");
                  }} />
              </label>
            </div>
            <label className="mt-5 block text-sm font-semibold" htmlFor="ticket-reply">
              Reply to customer
            </label>
            <textarea id="ticket-reply" rows={4} className={`${inputClass} mt-1.5`}
              value={reply} onChange={(e) => setReply(e.target.value)}
              placeholder="Write a helpful reply…" />
            {msg && <p role="status" className="mt-3 text-sm font-semibold text-primary-dark">{msg}</p>}
            <div className="mt-4 flex flex-wrap gap-3">
              <button className={btnPrimary} disabled={reply.trim().length < 2}
                onClick={async () => {
                  try {
                    await sendJson("POST",
                      `/api/support-desk/tickets/${encodeURIComponent(id)}/reply`,
                      { body: reply.trim() });
                    setReply("");
                    setMsg("Reply sent — ticket is now waiting on the customer.");
                    load();
                  } catch (e) { setMsg(e instanceof Error ? e.message : "Reply failed"); }
                }}>
                Send reply
              </button>
              <Link href="/admin/tickets" className={btnGhost}>Back to tickets</Link>
            </div>
          </Card>
        </div>
      )}
    </Shell>
  );
}
