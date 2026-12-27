"use client";
import { RealNotWiredPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { statusTone } from "@/components/order-ui";
import { Field, inputClass } from "@/components/ui";
import { formatNpr, nprToPaisa } from "@/lib/money";
import { uid, withAudit, type DemoRefund } from "@/lib/demo-db";

function DemoRefundsPage() {
  const { db, role, update } = useDemo();
  const [orderId, setOrderId] = useState(db.orders[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!orderId || !(value > 0) || reason.trim().length < 4)
      return setMsg("Pick a demo order, positive amount and a reason.");
    update((d) => {
      d.refunds.unshift({ id: uid("ref"), orderId, amountPaisa: nprToPaisa(value),
        reason: reason.trim(), status: "requested", createdAt: new Date().toISOString() });
      withAudit(d, role, "refund.request", `${orderId} ${formatNpr(nprToPaisa(value))} (demo)`);
    });
    setAmount(""); setReason(""); setMsg("Demo refund request recorded. No money moves in demo mode.");
  }
  function setStatus(refund: DemoRefund, status: DemoRefund["status"]) {
    update((d) => {
      const r = d.refunds.find((x) => x.id === refund.id); if (!r) return;
      r.status = status;
      if (status === "processed") {
        const o = d.orders.find((x) => x.id === r.orderId);
        if (o && o.paymentStatus === "collected") o.paymentStatus = "refunded";
        const pay = d.payments.find((p) => p.orderId === r.orderId);
        if (pay && pay.status === "collected") pay.status = "refunded";
      }
      withAudit(d, role, "refund.status", `${refund.orderId} → ${status} (demo)`);
    });
  }
  return (
    <DashboardShell kind="admin" title="Refunds (demo)">
      <PermissionGate permission="refunds:write">
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          <Card title="Demo refund requests">
            {db.refunds.length === 0 ? <p className="text-charcoal/65">No demo refunds.</p> : (
              <ul className="space-y-3">{db.refunds.map((r) => (
                <li key={r.id} className="border border-charcoal/10 rounded-2xl p-4">
                  <div className="flex flex-wrap gap-2 items-center justify-between">
                    <p className="font-bold">{r.orderId} · {formatNpr(r.amountPaisa)}</p>
                    <Badge tone={statusTone(r.status)}>{r.status}</Badge></div>
                  <p className="text-sm text-charcoal/65 mt-1">{r.reason}</p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {(["approved", "rejected", "processed"] as const).map((s) => (
                      <button key={s} className={btnGhost} disabled={r.status === s}
                        onClick={() => setStatus(r, s)}>Mark {s}</button>))}
                  </div>
                </li>))}</ul>
            )}
          </Card>
          <Card title="New demo refund request">
            <form onSubmit={submit} className="space-y-4" noValidate>
              <Field label="Demo order" htmlFor="orderId"><select id="orderId" className={inputClass}
                value={orderId} onChange={(e) => setOrderId(e.target.value)}>
                {db.orders.map((o) => <option key={o.id} value={o.id}>{o.id} — {formatNpr(o.totalPaisa)}</option>)}</select></Field>
              <Field label="Amount (NPR)" htmlFor="amount"><input id="amount" type="number" min="1" step="0.01"
                className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
              <Field label="Reason" htmlFor="reason"><input id="reason" className={inputClass}
                value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
              <div className="flex gap-3 items-center flex-wrap"><button className={btnPrimary} type="submit">Record request</button>
                {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}</div>
            </form>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function RefundsPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <RealNotWiredPage title="Refunds" />
    : <DemoRefundsPage />;
}
