"use client";
import { RealAccountOverview } from "@/components/account-real";
import { useBackend } from "@/components/use-backend";
import Link from "next/link";
import { useDemo } from "@/components/demo-provider";
import { useStore } from "@/components/store-provider";
import { Card, DashboardShell, Skeleton, Stat } from "@/components/dashboard";
import { OrderRow } from "@/components/order-ui";
import { formatNpr } from "@/lib/money";

function DemoAccountPage() {
  const { db, hydrated } = useDemo();
  const { wishlist } = useStore();
  const mine = db.orders.filter((o) => o.customerId === db.profile.id && o.status !== "cancelled");
  return (
    <DashboardShell kind="account" title={`Namaste, ${db.profile.fullName}`}>
      {!hydrated ? <Skeleton /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Demo orders" value={String(mine.length)} hint="Seed + your demo checkouts" />
            <Stat label="Pending (demo)" value={String(mine.filter((o) => o.status === "pending").length)} />
            <Stat label="Delivered (demo)" value={String(mine.filter((o) => o.status === "delivered").length)} />
            <Stat label="Demo spend" value={formatNpr(mine.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.totalPaisa, 0))} hint="Not real spending" />
          </div>
          <Card title="Recent demo orders">
            {mine.length === 0 ? <p className="text-charcoal/65">No demo orders yet. <Link className="font-semibold text-primary-dark" href="/shop">Browse products</Link></p> : (
              <div className="space-y-3">{mine.slice(0, 4).map((o) => <OrderRow key={o.id} order={o} href={`/account/orders/${o.id}`} />)}</div>
            )}
          </Card>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card title="Wishlist"><p>{wishlist.length} saved item(s) on this device.</p>
              <Link href="/account/wishlist" className="text-sm font-semibold text-primary-dark">Open wishlist →</Link></Card>
            <Card title="Notifications"><p>{db.notifications.filter((n) => n.audience === "customer" && !n.read).length} unread (demo).</p>
              <Link href="/account/notifications" className="text-sm font-semibold text-primary-dark">View →</Link></Card>
            <Card title="Support"><p>{db.tickets.filter((t) => t.customerId === db.profile.id && t.status !== "closed").length} open demo ticket(s).</p>
              <Link href="/account/support" className="text-sm font-semibold text-primary-dark">Get help →</Link></Card>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

export default function AccountPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured ? <RealAccountOverview /> : <DemoAccountPage />;
}
