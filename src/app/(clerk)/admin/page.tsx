"use client";
import { RealStatsPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import Link from "next/link";
import { useDemo } from "@/components/demo-provider";
import { Badge, Card, DashboardShell, Skeleton, Stat } from "@/components/dashboard";
import { OrderRow } from "@/components/order-ui";
import { formatNpr } from "@/lib/money";
import { reportAggregates } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoAdminOverviewPage() {
  const { db, hydrated } = useDemo();
  const r = reportAggregates(db);
  const maxGross = Math.max(1, ...r.byProduct.map((p) => p.totalPaisa));
  return (
    <DashboardShell kind="admin" title="Admin Overview (demo)">
      {!hydrated ? <Skeleton /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Demo revenue (COD collected)" value={formatNpr(r.revenuePaisa)} hint="Seed/demo only — not real revenue" />
            <Stat accent="green" label="Demo orders" value={String(r.totalOrders)} hint={`${r.pendingOrders} pending · ${r.deliveredOrders} delivered`} />
            <Stat accent="charcoal" label="Demo customers" value={String(r.customers)} hint="Seed profiles only" />
            <Stat accent="green" label="Open demo tickets" value={String(r.openTickets)} hint={`${r.products} demo products`} />
          </div>
          <div className="grid gap-6 xl:grid-cols-2 items-start">
            <Card title="Demo sales by product (gross, seed)">
              {r.byProduct.length === 0 ? <p className="text-charcoal/65">No demo sales yet.</p> : (
                <ul className="space-y-4">{r.byProduct.map((p, i) => (
                  <li key={p.name}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="font-semibold">{p.name} × {p.quantity}</span>
                      <span>{formatNpr(p.totalPaisa)}</span></div>
                    <div className="h-3 rounded-full bg-charcoal/10" role="img"
                      aria-label={`${p.name} demo gross ${formatNpr(p.totalPaisa)}`}>
                      <div className={`h-3 rounded-full transition-all ${i % 2 ? "bg-secondary" : "bg-primary"}`}
                        style={{ width: `${Math.max(4, (p.totalPaisa / maxGross) * 100)}%` }} />
                    </div>
                  </li>))}</ul>
              )}
              <p className="text-xs text-charcoal/65 mt-4">Simple CSS chart from demo DB aggregates. Real analytics need Supabase data.</p>
            </Card>
            <Card title="Low-stock alerts (demo stock)">
              {r.lowStock.length === 0 ? <p className="text-charcoal/65">No demo product is at/below its threshold.</p> : (
                <ul className="space-y-3">{r.lowStock.map((p) => (
                  <li key={p.id} className="flex justify-between items-center border border-charcoal/10 rounded-2xl px-4 py-3">
                    <span className="font-semibold">{p.name} {p.weightGrams} gm</span>
                    <Badge tone="amber">Demo stock {p.stock} / threshold {p.lowStockThreshold}</Badge>
                  </li>))}</ul>
              )}
              <Link href="/admin/inventory" className="inline-block mt-4 text-sm font-semibold text-primary-dark">Manage demo inventory →</Link>
            </Card>
          </div>
          <Card title="Quick actions (demo)">
            <div className="flex flex-wrap gap-2.5">
              {[["/admin/orders", "Review demo orders"], ["/admin/products", "Manage demo products"],
                ["/admin/inventory", "Check demo stock"], ["/admin/support", "Open demo support"],
                ["/admin/coupons", "Demo coupons"], ["/admin/reports", "Demo reports"]].map(([href, label]) => (
                <Link key={href} href={href}
                  className="inline-flex min-h-11 items-center rounded-full border border-secondary-dark px-4 py-2 text-sm font-semibold text-secondary-dark transition-colors hover:bg-secondary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-secondary-dark">
                  {label}
                </Link>
              ))}
            </div>
          </Card>
          <Card title="Recent demo orders">
            {db.orders.length === 0
              ? <p className="text-charcoal/65">No demo orders yet. Place a demo COD checkout on the storefront to see one here.</p>
              : <div className="space-y-3">{db.orders.slice(0, 5).map((o) =>
                  <OrderRow key={o.id} order={o} href="/admin/orders" />)}</div>}
          </Card>
          <Card title="Recent demo activity">
            {db.auditLogs.length === 0 ? <p className="text-charcoal/65">No demo activity recorded yet.</p> : (
            <ul className="space-y-2 text-sm">{db.auditLogs.slice(0, 6).map((a) => (
              <li key={a.id} className="flex flex-wrap gap-2 justify-between border-b border-charcoal/10 pb-2">
                <span><strong>{a.action}</strong> — {a.detail}</span>
                <span className="text-charcoal/65">{a.actorRole} · {new Date(a.createdAt).toLocaleString("en-GB")}</span>
              </li>))}</ul>)}
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}

export default function AdminOverviewPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealStatsPage /> : <DemoAdminOverviewPage />;
}
