"use client";
import { RealNotWiredPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate, Stat } from "@/components/dashboard";
import { statusTone } from "@/components/order-ui";
import { Field, inputClass } from "@/components/ui";
import { formatNpr } from "@/lib/money";
import {
  ORDER_STATUS_LABELS, approveReturn, processReturnRefund, withAudit,
  type DemoOrder,
} from "@/lib/demo-db";

const RETURN_STATUSES = ["return_requested", "returned", "refunded"] as const;

function DemoReturnsPage() {
  const { db, role, update } = useDemo();
  const [filter, setFilter] = useState<string>("all");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const orders = db.orders.filter((o) =>
    (RETURN_STATUSES as readonly string[]).includes(o.status) &&
    (filter === "all" || o.status === filter));

  function act(order: DemoOrder, kind: "approve" | "refund") {
    const note = (notes[order.id] ?? "").trim();
    try {
      update((d) => {
        const next = kind === "approve"
          ? approveReturn(d, order.id, role, note)
          : processReturnRefund(d, order.id, role, note);
        Object.assign(d, next);
        withAudit(d, role, kind === "approve" ? "return.approve" : "return.refund",
          `${order.id} (demo)`);
      });
      setNotes({ ...notes, [order.id]: "" });
      setMsg(kind === "approve"
        ? `${order.id} marked Returned (demo).`
        : `${order.id} refund processed in demo data — no money moves.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Action failed.");
    }
  }
  function addNote(order: DemoOrder) {
    const note = (notes[order.id] ?? "").trim();
    if (note.length < 3) return setMsg("Write a note first (3+ characters).");
    update((d) => {
      const rec = d.returns.find((r) => r.orderId === order.id && r.status !== "refunded")
        ?? d.returns.find((r) => r.orderId === order.id);
      if (rec) { rec.notes.push(note); rec.updatedAt = new Date().toISOString(); }
      const o = d.orders.find((x) => x.id === order.id);
      if (o) o.internalNotes.push(note);
      withAudit(d, role, "return.note", order.id);
    });
    setNotes({ ...notes, [order.id]: "" });
    setMsg(`Note added to ${order.id} (demo).`);
  }

  return (
    <DashboardShell kind="admin" title="Returns (demo)">
      <PermissionGate permission="returns:write">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Return Requested (demo)"
              value={String(db.orders.filter((o) => o.status === "return_requested").length)} />
            <Stat label="Returned (demo)"
              value={String(db.orders.filter((o) => o.status === "returned").length)} />
            <Stat label="Refunded (demo)"
              value={String(db.orders.filter((o) => o.status === "refunded").length)}
              hint="Demo data only — no real refunds" />
          </div>
          <Card title="Demo returns inbox">
            <div className="flex flex-wrap gap-3 items-end mb-4">
              <Field label="Status filter" htmlFor="return-filter">
                <select id="return-filter" className={inputClass} value={filter}
                  onChange={(e) => setFilter(e.target.value)}>
                  <option value="all">All return states</option>
                  {RETURN_STATUSES.map((s) => (
                    <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>))}
                </select></Field>
              {msg && <p role="status" className="text-sm text-charcoal/70 pb-2">{msg}</p>}
            </div>
            {orders.length === 0 ? (
              <p className="text-charcoal/65">
                No demo orders in a return state. Customers request returns from a
                Delivered order in Account → Orders.
              </p>
            ) : (
              <ul className="space-y-3">{orders.map((o) => {
                const rec = db.returns.find((r) => r.orderId === o.id);
                const refund = db.refunds.find((r) => r.orderId === o.id && r.status === "processed");
                return (
                  <li key={o.id} className="border border-charcoal/10 rounded-2xl p-4">
                    <div className="flex flex-wrap gap-2 items-center justify-between">
                      <p className="font-bold">{o.id} · {o.customerName} · {formatNpr(o.totalPaisa)}</p>
                      <div className="flex gap-2">
                        <Badge tone={statusTone(o.status)}>{ORDER_STATUS_LABELS[o.status]}</Badge>
                        {rec && <Badge>Return: {rec.status}</Badge>}
                      </div>
                    </div>
                    <p className="text-sm text-charcoal/65 mt-1">
                      {o.items.map((i) => `${i.name} ${i.weightGrams}g × ${i.quantity}`).join(", ")}
                      {" · "}payment {o.paymentStatus}
                      {refund && ` · refund ${formatNpr(refund.amountPaisa)} processed (demo)`}
                    </p>
                    {rec?.reason && <p className="text-sm text-charcoal/65 mt-1">Reason: {rec.reason}</p>}
                    {(rec?.notes.length ?? 0) > 0 && (
                      <ul className="text-sm text-charcoal/60 mt-2 list-disc pl-5">
                        {rec!.notes.map((n, i) => <li key={i}>{n}</li>)}
                      </ul>)}
                    <div className="flex flex-wrap gap-2 mt-3 items-center">
                      <input aria-label={`Note for ${o.id}`} className={`${inputClass} max-w-xs`}
                        placeholder="Internal note (optional)"
                        value={notes[o.id] ?? ""}
                        onChange={(e) => setNotes({ ...notes, [o.id]: e.target.value })} />
                      <button className={btnGhost} onClick={() => addNote(o)}>Add note</button>
                      {o.status === "return_requested" && (
                        <button className={btnPrimary} onClick={() => act(o, "approve")}>
                          Approve return → Returned</button>)}
                      {o.status === "returned" && (
                        <button className={btnPrimary} onClick={() => act(o, "refund")}>
                          Process refund → Refunded</button>)}
                      {o.status === "refunded" && (
                        <span className="text-sm text-charcoal/55">Terminal state — refund complete (demo).</span>)}
                    </div>
                  </li>
                );
              })}</ul>
            )}
            <p className="text-xs text-charcoal/55 mt-4">
              Transitions follow the Phase 4 rules (Return Requested → Returned → Refunded)
              and are recorded in order history + audit log. Real refunds need the backend
              and owner-confirmed return policy.
            </p>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function ReturnsPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <RealNotWiredPage title="Returns" />
    : <DemoReturnsPage />;
}
