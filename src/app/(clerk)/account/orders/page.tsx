"use client";
import { useEffect, useState } from "react";
import { useBackend } from "@/components/use-backend";
import type { RealOrder } from "@/lib/orders-shared";
import { useDemo } from "@/components/demo-provider";
import { Card, DashboardShell } from "@/components/dashboard";
import { SkeletonOrderList } from "@/components/skeleton";
import { Delayed, useDelayedFlag } from "@/components/delayed-skeleton";
import { OrderRow } from "@/components/order-ui";
import { ClaimOrderForm } from "@/components/claim-order-form";
import Link from "next/link";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/demo-db";
import { inputClass } from "@/components/ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { DUR, EASE } from "@/lib/motion";

/** Order rows fade/collapse out when cancelled or filtered away. Height is
 *  the one layout property allowed here: the row is leaving the document. */
function OrderRows({ orders }: { orders: { id: string }[] }) {
  const reduced = useReducedMotion();
  return (
    <div className="space-y-3">
      <AnimatePresence initial={false}>
        {orders.map((o) => (
          <motion.div key={o.id} layout={!reduced} className="overflow-hidden"
            exit={reduced ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: DUR.base, ease: EASE.out }}>
            <OrderRow order={o as never} href={`/account/orders/${o.id}`} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function DemoOrdersPage() {
  const { db, hydrated } = useDemo();
  const [filter, setFilter] = useState("all");
  const showSkeleton = useDelayedFlag(!hydrated, 150, 300);
  const mine = db.orders.filter((o) => o.customerId === db.profile.id && o.status !== "cancelled" && (filter === "all" || o.status === filter));
  return (
    <DashboardShell kind="account" title="My Orders (demo)">
      {showSkeleton ? <SkeletonOrderList /> : !hydrated ? null : (
        <Card>
          <label className="block max-w-xs mb-5 text-sm font-semibold">Filter by status
            <select aria-label="Filter orders by status" className={`${inputClass} mt-1.5`} value={filter}
              onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All demo orders</option>
              {ORDER_STATUSES.filter((s) => s !== "cancelled").map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>)}
            </select></label>
          {mine.length === 0
            ? <p className="text-charcoal/65 py-8 text-center">No demo orders with this status.</p>
            : <OrderRows orders={mine} />}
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
  const showSkeleton = useDelayedFlag(orders === null && !error, 150, 300);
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
          : showSkeleton ? <SkeletonOrderList />
          : orders === null ? null
          : orders.length === 0 ? (
            <div className="py-6 text-center">
              <p className="font-bold">No orders in this account yet.</p>
              <p className="mt-2 text-sm text-charcoal/65">Place an order and it will appear here, or add a past guest order with its claim code.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <Link href="/shop" className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold">Shop Pickloo jars</Link>
                <ClaimOrderForm onClaimed={() => window.location.reload()} />
              </div>
            </div>)
          : mine.length === 0
            ? <p className="text-charcoal/65 py-8 text-center">No orders with this status yet.</p>
            : <OrderRows orders={mine} />}
        {orders && orders.length > 0 && (
          <div className="mt-6 border-t border-line pt-4">
            <p className="mb-3 text-sm text-charcoal/65">Ordered as a guest before? Add that order here.</p>
            <ClaimOrderForm onClaimed={() => window.location.reload()} />
          </div>)}
      </Card>
    </DashboardShell>
  );
}

export default function OrdersPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="account" title="My Orders"><Delayed><SkeletonOrderList /></Delayed></DashboardShell>;
  return backend.dbConfigured ? <RealOrdersPage /> : <DemoOrdersPage />;
}
