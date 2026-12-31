"use client";
import { RealStatsPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useDemo } from "@/components/demo-provider";
import { btnPrimary, Card, DashboardShell, PermissionGate, Stat } from "@/components/dashboard";
import { formatNpr } from "@/lib/money";
import { ORDER_STATUS_LABELS, ordersToCsv, reportAggregates, withAudit, type OrderStatus } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoReportsPage() {
  const { db, role, update } = useDemo();
  const r = reportAggregates(db);
  function exportCsv() {
    const blob = new Blob([ordersToCsv(db)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "pickloo-demo-orders.csv"; a.click();
    URL.revokeObjectURL(url);
    update((d) => { withAudit(d, role, "report.export", "Exported demo orders CSV"); });
  }
  return (
    <DashboardShell kind="admin" title="Reports (demo)">
      <PermissionGate permission="reports:read">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Demo gross (excl. cancelled)" value={formatNpr(r.grossPaisa)} />
            <Stat label="COD collected (demo)" value={formatNpr(r.revenuePaisa)} />
            <Stat label="Coupon discounts (demo)" value={formatNpr(r.discountsPaisa)} />
            <Stat label="Refunds processed (demo)" value={formatNpr(r.refundsPaisa)} />
          </div>
          <div className="grid gap-6 xl:grid-cols-2 items-start">
            <Card title="Demo orders by status">
              <ul className="space-y-2 text-sm">{Object.entries(r.byStatus).map(([status, count]) => (
                <li key={status} className="flex justify-between border-b border-charcoal/10 pb-2">
                  <span>{ORDER_STATUS_LABELS[status as OrderStatus]}</span><strong>{count}</strong></li>))}</ul>
              <button className={`${btnPrimary} mt-5`} onClick={exportCsv}>Export demo orders CSV</button>
              <p className="text-xs text-charcoal/65 mt-3">CSV contains demo orders only (DEMO- ids, paisa columns).</p>
            </Card>
            <Card title="Demo sales by product">
              {r.byProduct.length === 0 ? <p className="text-charcoal/65">No demo sales yet.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left border-b border-charcoal/15"><th className="py-2">Product</th><th>Qty</th><th className="text-right">Gross</th></tr></thead>
                  <tbody>{r.byProduct.map((p) => (
                    <tr key={p.name} className="border-b border-charcoal/10">
                      <td className="py-2.5 font-medium">{p.name}</td><td>{p.quantity}</td>
                      <td className="text-right font-semibold">{formatNpr(p.totalPaisa)}</td></tr>))}</tbody>
                </table>
              )}
              <p className="text-sm text-charcoal/65 mt-4">Delivery fees are excluded — pending owner confirmation, never estimated here.
              Online-payment reconciliation waits for gateway sandbox/live data.</p>
            </Card>
          </div>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function ReportsPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealStatsPage /> : <DemoReportsPage />;
}
