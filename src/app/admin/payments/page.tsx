"use client";
import { RealNotWiredPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, Card, DashboardShell, PermissionGate, Stat } from "@/components/dashboard";
import { statusTone } from "@/components/order-ui";
import { formatNpr } from "@/lib/money";
import { can, withAudit } from "@/lib/demo-db";

function DemoAdminPaymentsPage() {
  const { db, role, update } = useDemo();
  const collected = db.payments.filter((p) => p.status === "collected").reduce((s, p) => s + p.amountPaisa, 0);
  const pending = db.payments.filter((p) => p.status === "pending").reduce((s, p) => s + p.amountPaisa, 0);
  const canFinance = can(role, "refunds:write");
  return (
    <DashboardShell kind="admin" title="Payments (demo)">
      <PermissionGate permission="payments:read">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="COD collected (demo)" value={formatNpr(collected)} hint="Reconciliation preview only" />
            <Stat label="COD pending (demo)" value={formatNpr(pending)} />
            <Stat label="Gateway payments" value="Not connected" hint="eSewa/Khalti/Fonepay need merchant + sandbox" />
          </div>
          <Card title="Demo COD payments">
            <div className="overflow-x-auto"><table className="w-full text-sm min-w-[640px]">
              <thead><tr className="text-left border-b border-charcoal/15"><th className="py-2">Reference</th><th>Order</th><th>Method</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{db.payments.map((p) => (
                <tr key={p.id} className="border-b border-charcoal/10">
                  <td className="py-2.5 font-medium">{p.reference}</td><td>{p.orderId}</td><td>{p.method}</td>
                  <td className="font-semibold">{formatNpr(p.amountPaisa)}</td>
                  <td><Badge tone={statusTone(p.status)}>{p.status}</Badge></td>
                  <td className="py-1.5">{p.status === "pending" && (
                    <button className={btnGhost} disabled={!canFinance}
                      title={canFinance ? "Mark demo COD collected" : "Needs finance/admin demo role"}
                      onClick={() => update((d) => {
                        const pay = d.payments.find((x) => x.id === p.id); if (pay) pay.status = "collected";
                        const o = d.orders.find((x) => x.id === p.orderId); if (o) o.paymentStatus = "collected";
                        withAudit(d, role, "payment.cod-collected", `${p.reference} (demo)`);
                      })}>Mark collected</button>)}
                  </td>
                </tr>))}</tbody></table></div>
            {!canFinance && <p className="text-sm text-charcoal/65 mt-3">Marking COD collected needs the finance/admin demo role.</p>}
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function AdminPaymentsPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <RealNotWiredPage title="Payments" />
    : <DemoAdminPaymentsPage />;
}
