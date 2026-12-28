"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, DashboardShell, Skeleton, Stat } from "./dashboard";
import { OrderRow } from "./order-ui";
import { formatNpr } from "@/lib/money";
import type { RealOrder } from "@/lib/orders-shared";
import { AdminDashboardCard } from "./admin-dashboard-link";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function useMyOrders() {
  const [orders, setOrders] = useState<RealOrder[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/account/orders")
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error ?? "Could not load orders.");
        setOrders(data.orders);
      })
      .catch((e) => setError(e.message));
  }, []);
  return { orders, error };
}

export function RealAccountOverview() {
  const { orders, error } = useMyOrders();
  return (
    <DashboardShell kind="account" title="My Account" real>
      <div className="mb-6 empty:hidden"><AdminDashboardCard /></div>
      {error ? (
        <Card><p role="alert" className="text-primary-dark">{error}</p></Card>
      ) : !orders ? (
        <Skeleton />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Orders" value={String(orders.length)} />
            <Stat accent="green" label="Delivered"
              value={String(orders.filter((o) => o.status === "delivered").length)} />
            <Stat accent="charcoal" label="Total ordered"
              value={formatNpr(orders.filter((o) => o.status !== "cancelled")
                .reduce((s, o) => s + o.totalPaisa, 0))} />
          </div>
          <Card title="Recent orders">
            {orders.length === 0 ? (
              <p className="text-charcoal/65">
                No orders yet. <Link href="/shop" className="font-semibold text-primary-dark underline">Shop Pickloo jars</Link>
              </p>
            ) : (
              <div className="space-y-3">
                {orders.slice(0, 5).map((o) => (
                  <OrderRow key={o.id} order={o} href={`/account/orders/${o.id}`} />
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}

export function RealPaymentsPage() {
  const { orders, error } = useMyOrders();
  return (
    <DashboardShell kind="account" title="Payments" real>
      <Card title="Cash on Delivery payments">
        {error ? <p role="alert" className="text-primary-dark">{error}</p>
          : !orders ? <PanelSkeleton />
          : orders.length === 0 ? <p className="text-charcoal/65">No orders yet — COD payments appear here per order.</p>
          : (
            <ul className="divide-y divide-line text-sm">
              {orders.map((o) => (
                <li key={o.id} className="py-3 flex flex-wrap justify-between gap-2">
                  <span><strong>{o.id}</strong> · Cash on Delivery</span>
                  <span>{formatNpr(o.totalPaisa)} · {o.paymentStatus}</span>
                </li>
              ))}
            </ul>
          )}
        <p className="mt-4 text-sm text-charcoal/60">
          eSewa / Khalti / Fonepay are not connected yet — Cash on Delivery is
          the current payment method.
        </p>
      </Card>
    </DashboardShell>
  );
}

export function RealSettingsPage() {
  return (
    <DashboardShell kind="account" title="Settings" real>
      <div className="space-y-6">
        <AdminDashboardCard />
        <Card title="Settings">
          <p className="text-charcoal/65">
            Notification preferences are not connected yet, so nothing is
            shown here rather than placeholder toggles. Orders, addresses,
            profile, reviews and support are live in the other sections.
          </p>
        </Card>
      </div>
    </DashboardShell>
  );
}

export function RealAccountNotWiredPage({ title }: { title: string }) {
  return (
    <DashboardShell kind="account" title={title} real>
      <Card title={title}>
        <p className="text-charcoal/65">
          This area is not connected yet, so nothing is shown here rather than
          placeholder data. Orders, addresses, profile, reviews and support
          are live in the other sections.
        </p>
      </Card>
    </DashboardShell>
  );
}
