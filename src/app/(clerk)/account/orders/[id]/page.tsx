"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useBackend } from "@/components/use-backend";
import { deliveryChargeLabel, type RealOrder } from "@/lib/orders-shared";
import { usePathname } from "next/navigation";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, Card, DashboardShell, Skeleton } from "@/components/dashboard";
import { ORDER_STATUS_LABELS, canCustomerCancel, canCustomerRequestReturn, requestOrderCancellation, requestOrderReturn, withAudit } from "@/lib/demo-db";
import { Invoice, OrderTimeline, statusTone } from "@/components/order-ui";
import { CopyButton } from "@/components/copy-button";

function DemoOrderDetailPage() {
  const { db, hydrated, update } = useDemo();
  const id = decodeURIComponent(usePathname().split("/").pop() ?? "");
  const order = db.orders.find((o) => o.id === id && o.customerId === db.profile.id);
  return (
    <DashboardShell kind="account" title={id || "Order detail"}>
      {!hydrated ? <Skeleton /> : !order ? (
        <Card><p className="font-bold text-lg">Demo order not found</p>
          <p className="text-charcoal/65 mt-2">It may belong to another demo customer, or demo data was reset.</p>
          <Link href="/account/orders" className="inline-block mt-4 font-semibold text-primary-dark">← Back to orders</Link></Card>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2 items-center">
            <Badge tone={statusTone(order.status)}>{ORDER_STATUS_LABELS[order.status]}</Badge>
            <Badge tone={statusTone(order.paymentStatus)}>COD {order.paymentStatus}</Badge>
            <span className="text-sm text-charcoal/65">Placed {new Date(order.createdAt).toLocaleString("en-GB")} (demo)</span>
            {canCustomerCancel(order.status) && (
              <button type="button" className={btnGhost}
                onClick={() => update((d) => withAudit(requestOrderCancellation(d, order.id, d.profile.id), "customer", "order.cancel_request", order.id))}>
                Request cancellation (demo)
              </button>
            )}
            {canCustomerRequestReturn(order.status) && (
              <button type="button" className={btnGhost}
                onClick={() => update((d) => withAudit(requestOrderReturn(d, order.id, d.profile.id), "customer", "order.return_request", order.id))}>
                Request return (demo)
              </button>
            )}
          </div>
          <div className="grid gap-6 xl:grid-cols-2 items-start">
            <Card title="Status timeline (demo)"><OrderTimeline order={order} />
              <p className="mt-4 text-sm text-charcoal/65">Delivery charge: {order.deliveryPaisa === null ? "to be confirmed by owner" : "included"}.
              Track this demo order any time at <Link href="/track-order" className="font-semibold text-primary-dark">Track Order</Link> with ID {order.id}.</p>
            </Card>
            <Invoice order={order} />
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

function RealOrderDetailPage() {
  const id = decodeURIComponent(usePathname().split("/").pop() ?? "");
  const [order, setOrder] = useState<RealOrder | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch(`/api/account/orders/${encodeURIComponent(id)}`)
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error ?? "Order not found.");
        setOrder(data.order);
      })
      .catch((e) => setError(e.message));
  }, [id]);
  async function act(action: "cancel" | "return") {
    setBusy(true);
    try {
      const res = await fetch(`/api/account/orders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not update the order.");
      setOrder(data.order);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the order.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <DashboardShell kind="account" title={id || "Order detail"} real>
      {error && !order ? (
        <Card><p className="font-bold text-lg">Order not found</p>
          <p className="text-charcoal/65 mt-2">{error}</p>
          <Link href="/account/orders" className="inline-block mt-4 font-semibold text-primary-dark">← Back to orders</Link></Card>
      ) : !order ? <Skeleton /> : (
        <div className="space-y-6">
          {error && <p role="alert" className="text-primary-dark">{error}</p>}
          <div className="flex flex-wrap gap-2 items-center">
            <Badge tone={statusTone(order.status)}>{ORDER_STATUS_LABELS[order.status]}</Badge>
            <Badge tone={statusTone(order.paymentStatus)}>COD {order.paymentStatus}</Badge>
            <span className="font-mono font-bold">{order.id}</span><CopyButton value={order.id} label="Copy ID" />
            <span className="text-sm text-charcoal/65">Placed {new Date(order.createdAt).toLocaleString("en-GB")}</span>
            {order.claimedAt && <span className="w-full text-sm text-charcoal/65">Added to your account on {new Date(order.claimedAt).toLocaleDateString("en-GB")} with your claim code.</span>}
            <span className="w-full text-sm text-charcoal/65">Ordered from your account for delivery to {order.customerName}.</span>
            {canCustomerCancel(order.status) && (
              <button type="button" className={btnGhost} disabled={busy} onClick={() => act("cancel")}>
                Request cancellation
              </button>
            )}
            {canCustomerRequestReturn(order.status) && (
              <button type="button" className={btnGhost} disabled={busy} onClick={() => act("return")}>
                Request return
              </button>
            )}
          </div>
          <div className="grid gap-6 xl:grid-cols-2 items-start">
            <Card title="Status timeline"><OrderTimeline order={order} />
              <p className="mt-4 text-sm text-charcoal/65">Delivery: {deliveryChargeLabel(order)}.
              Track this order any time at <Link href={`/track-order?order=${encodeURIComponent(order.id)}&phone=${encodeURIComponent(order.phone)}`} className="font-semibold text-primary-dark">Track this order</Link> with ID {order.id}.</p>
            </Card>
            <Invoice order={order} real />
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

export default function OrderDetailPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="account" title="Order detail"><Skeleton /></DashboardShell>;
  return backend.dbConfigured ? <RealOrderDetailPage /> : <DemoOrderDetailPage />;
}
