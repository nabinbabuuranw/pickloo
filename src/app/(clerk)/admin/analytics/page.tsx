"use client";
import { RealStatsPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useDemo } from "@/components/demo-provider";
import { Card, DashboardShell, PermissionGate, Stat } from "@/components/dashboard";
import { formatNpr } from "@/lib/money";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, reportAggregates } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoAnalyticsPage() {
  const { db } = useDemo();
  const r = reportAggregates(db);
  const maxStatus = Math.max(1, ...Object.values(r.byStatus));
  const aov = r.totalOrders ? Math.round(r.grossPaisa / Math.max(1, db.orders.filter((o) => o.status !== "cancelled").length)) : 0;
  const byDay = new Map<string, number>();
  for (const o of db.orders) {
    const day = o.createdAt.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  const days = [...byDay.entries()].sort();
  const maxDay = Math.max(1, ...days.map(([, n]) => n));
  return (
    <DashboardShell kind="admin" title="Analytics (demo)">
      <PermissionGate permission="analytics:read">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Demo orders" value={String(r.totalOrders)} />
            <Stat label="Avg demo order value" value={formatNpr(aov)} hint="Excl. cancelled, excl. delivery" />
            <Stat label="Demo customers" value={String(r.customers)} />
            <Stat label="Open demo tickets" value={String(r.openTickets)} />
          </div>
          <div className="grid gap-6 xl:grid-cols-2 items-start">
            <Card title="Demo orders by day (seed dates)">
              <div className="flex items-end gap-2 h-40" role="img"
                aria-label={`Demo orders per day: ${days.map(([d, n]) => `${d}: ${n}`).join(", ")}`}>
                {days.map(([day, n]) => (
                  <div key={day} className="flex-1 flex flex-col items-center gap-1.5">
                    <span className="text-xs font-bold">{n}</span>
                    <div className="w-full rounded-t-lg bg-charcoal-deep transition-all"
                      style={{ height: `${Math.max(8, (n / maxDay) * 110)}px` }} />
                    <span className="text-[11px] text-charcoal/65">{day.slice(5)}</span>
                  </div>))}
              </div>
            </Card>
            <Card title="Demo order funnel by status">
              <ul className="space-y-3">{ORDER_STATUSES.map((s) => (
                <li key={s}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-semibold">{ORDER_STATUS_LABELS[s]}</span><span>{r.byStatus[s] ?? 0}</span></div>
                  <div className="h-3 rounded-full bg-charcoal/10">
                    <div className="h-3 rounded-full bg-primary-dark transition-all"
                      style={{ width: `${Math.max(2, ((r.byStatus[s] ?? 0) / maxStatus) * 100)}%` }} />
                  </div>
                </li>))}</ul>
              <p className="text-xs text-charcoal/65 mt-4">CSS/SVG-free bar charts from demo aggregates only. Traffic, conversion and search analytics need a real analytics setup after launch approval.</p>
            </Card>
          </div>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function AnalyticsPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealStatsPage /> : <DemoAnalyticsPage />;
}
