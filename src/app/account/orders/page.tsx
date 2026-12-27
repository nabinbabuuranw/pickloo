"use client";
import { useEffect, useState } from "react";
import { useBackend } from "@/components/use-backend";
import type { RealOrder } from "@/lib/orders-shared";
import { useDemo } from "@/components/demo-provider";
import { Card, DashboardShell, Skeleton } from "@/components/dashboard";
import { OrderRow } from "@/components/order-ui";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/demo-db";
import { inputClass } from "@/components/ui";

function DemoOrdersPage() {
  const { db, hydrated } = useDemo();
  const [filter, setFilter] = useState("all");
  const mine = db.orders.filter((o) => o.customerId === db.profile.id && o.status !== "cancelled" && (filter === "all" || o.status === filter));
  return (
    <DashboardShell kind="account" title="My Orders (demo)">
      {!hydrated ? <Skeleton /> : (
        <Card>
          <label className="block max-w-xs mb-5 text-sm font-semibold">Filter by status
            <select aria-label="Filter orders by status" className={`${inputClass} mt-1.5`} value={filter}
              onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All demo orders</option>
              {ORDER_STATUSES.filter((s) => s !== "cancelled").map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>)}
            </select></label>
          {mine.length === 0
            ? <p className="text-charcoal/65 py-8 text-center">No demo orders with this status.</p>
            : <div className="space-y-3">{mine.map((o) => <OrderRow key={o.id} order={o} href={`/account/orders/${o.id}`} />)}</div>}
        </Card>
      )}
    </DashboardShell>
  );
}

function RealOrdersPage() {
  const [filter, setFilter] = useState("all");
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
  const mine = (orders ?? []).filter((o) => filter === "all" || o.status === filter);
  return (
    <DashboardShell kind="account" title="My Orders" real>
      <Card>
        <label className="block max-w-xs mb-5 text-sm font-semibold">Filter by status
          <select aria-label="Filter orders by status" className={`${inputClass} mt-1.5`} value={filter}
            onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All orders</option>
            {ORDER_STATUSES.filter((s) => s !== "cancelled").map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>)}
          </select></label>
        {error ? <p role="alert" className="text-primary-dark py-6 text-center">{error}</p>
          : orders === null ? <Skeleton />
          : mine.length === 0
            ? <p className="text-charcoal/65 py-8 text-center">No orders with this status yet.</p>
            : <div className="space-y-3">{mine.map((o) => <OrderRow key={o.id} order={o} href={`/account/orders/${o.id}`} />)}</div>}
      </Card>
    </DashboardShell>
  );
}

export default function OrdersPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="account" title="My Orders"><Skeleton /></DashboardShell>;
  return backend.dbConfigured ? <RealOrdersPage /> : <DemoOrdersPage />;
}
