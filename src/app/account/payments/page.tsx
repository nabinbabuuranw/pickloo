"use client";
import { RealPaymentsPage } from "@/components/account-real";
import { useBackend } from "@/components/use-backend";
import Link from "next/link";
import { useDemo } from "@/components/demo-provider";
import { Badge, Card, DashboardShell, Skeleton } from "@/components/dashboard";
import { statusTone } from "@/components/order-ui";
import { formatNpr } from "@/lib/money";

function DemoPaymentsPage() {
  const { db, hydrated } = useDemo();
  const myOrderIds = new Set(db.orders.filter((o) => o.customerId === db.profile.id).map((o) => o.id));
  const payments = db.payments.filter((p) => myOrderIds.has(p.orderId));
  const refunds = db.refunds.filter((r) => myOrderIds.has(r.orderId));
  return (
    <DashboardShell kind="account" title="Payments (demo)">
      {!hydrated ? <Skeleton /> : (
        <div className="space-y-6">
          <Card title="Demo payment history — Cash on Delivery only">
            <p className="text-sm text-charcoal/65 mb-4">eSewa / Khalti / Fonepay are not connected. COD collection below is demo state only.</p>
            {payments.length === 0 ? <p className="text-charcoal/65">No demo payments yet.</p> : (
              <div className="overflow-x-auto"><table className="w-full text-sm min-w-[560px]">
                <thead><tr className="text-left border-b border-charcoal/15"><th className="py-2">Reference</th><th>Order</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>{payments.map((p) => (
                  <tr key={p.id} className="border-b border-line">
                    <td className="py-2.5 font-medium">{p.reference}</td>
                    <td><Link href={`/account/orders/${p.orderId}`} className="font-semibold text-primary-dark">{p.orderId}</Link></td>
                    <td>{p.method}</td><td className="font-semibold">{formatNpr(p.amountPaisa)}</td>
                    <td><Badge tone={statusTone(p.status)}>{p.status}</Badge></td></tr>))}
                </tbody></table></div>
            )}
          </Card>
          <Card title="Demo refunds">
            {refunds.length === 0 ? <p className="text-charcoal/65">No demo refunds for your orders.</p> : (
              <ul className="space-y-2 text-sm">{refunds.map((r) => (
                <li key={r.id} className="flex flex-wrap gap-2 items-center justify-between border border-line rounded-2xl px-4 py-3">
                  <span><strong>{r.orderId}</strong> · {r.reason}</span>
                  <span className="flex gap-2 items-center"><strong>{formatNpr(r.amountPaisa)}</strong>
                  <Badge tone={statusTone(r.status)}>{r.status}</Badge></span></li>))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}

export default function PaymentsPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured ? <RealPaymentsPage /> : <DemoPaymentsPage />;
}
