"use client";
import Link from "next/link";
import { formatNpr } from "@/lib/money";
import { ORDER_FLOW, ORDER_STATUS_LABELS } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/order-status";
import { deliveryChargeLabel } from "@/lib/orders-shared";
import { PrinterIcon } from "./bill";
import { CopyButton } from "./copy-button";

/** Structural order shape shared by demo orders and real DB orders. */
export interface OrderLike {
  id: string;
  customerName: string;
  phone: string;
  province: string;
  district: string;
  municipality: string;
  ward: string;
  city: string;
  locality: string;
  address: string;
  items: { productId: string; name: string; weightGrams: number; unitPricePaisa: number; quantity: number;
    isPreorder?: boolean; preorderDispatchDate?: string | null }[];
  subtotalPaisa: number;
  discountPaisa: number;
  couponCode: string;
  deliveryPaisa: number | null;
  deliveryFeeStatus?: "phone" | "charged" | "free";
  deliveryAreaName?: string;
  deliveryZoneName?: string;
  totalPaisa: number;
  status: OrderStatus;
  paymentStatus: string;
  paymentMethod?: string;
  hasPreorder?: boolean;
  history: { status: OrderStatus; at: string; note: string }[];
  createdAt: string;
}
import { Badge, Card } from "./dashboard";

export function statusTone(s: string): "green" | "red" | "amber" | "neutral" {
  if (s === "delivered" || s === "refunded" || s === "collected" || s === "paid" || s === "approved" || s === "processed" || s === "resolved") return "green";
  if (s === "cancelled" || s === "rejected" || s === "failed" || s === "urgent") return "red";
  if (s === "pending" || s === "payment_pending" || s === "return_requested" || s === "open" || s === "requested" || s === "high") return "amber";
  return "neutral";
}
export function OrderRow({ order, href }: { order: OrderLike; href: string }) {
  return (
    <article className="flex flex-wrap gap-3 items-center justify-between border border-line rounded-2xl px-5 py-4 transition-colors hover:border-secondary/50 hover:bg-warm">
      <div>
        <span className="flex flex-wrap items-center gap-2">
          <Link href={href} className="font-mono font-extrabold hover:text-primary-dark">{order.id}</Link>
          <CopyButton value={order.id} label="Copy ID" />
          <Link href={`/track-order?order=${encodeURIComponent(order.id)}&phone=${encodeURIComponent(order.phone)}`}
            className="text-xs font-semibold text-primary-dark underline">Track</Link>
        </span>
        <p className="text-sm text-charcoal/65">
          {new Date(order.createdAt).toLocaleDateString("en-GB")} · {order.items.reduce((s, i) => s + i.quantity, 0)} item(s) · {order.customerName}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <Badge tone={statusTone(order.status)}>{ORDER_STATUS_LABELS[order.status]}</Badge>
        <Badge tone={statusTone(order.paymentStatus)}>{(order.paymentMethod ?? "cod").toUpperCase()} {order.paymentStatus}</Badge>
        <span className="font-extrabold">{formatNpr(order.totalPaisa)}</span>
      </div>
    </article>
  );
}
export function OrderTimeline({ order }: { order: OrderLike }) {
  const flowIndex = ORDER_FLOW.indexOf(order.status);
  const inReturnFlow = ["return_requested", "returned", "refunded"].includes(order.status);
  return (
    <div>
      {order.status !== "cancelled" && (
        <ol aria-label="Order progress" className="flex flex-wrap gap-x-1 gap-y-2 mb-5">
          {ORDER_FLOW.map((step, i) => {
            const done = inReturnFlow || (flowIndex >= 0 && i <= flowIndex);
            return (
              <li key={step} className="flex items-center gap-1">
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${done ? "bg-primary-dark text-white" : "bg-charcoal/5 text-charcoal/50"}`}
                  aria-current={order.status === step ? "step" : undefined}>
                  {ORDER_STATUS_LABELS[step]}
                </span>
                {i < ORDER_FLOW.length - 1 && <span aria-hidden="true" className="text-charcoal/30">→</span>}
              </li>
            );
          })}
          {inReturnFlow && (
            <li className="flex items-center gap-1">
              <span aria-hidden="true" className="text-charcoal/30">→</span>
              <span className="rounded-full px-2.5 py-1 text-xs font-semibold bg-warning-soft text-warning" aria-current="step">
                {ORDER_STATUS_LABELS[order.status]}
              </span>
            </li>
          )}
        </ol>
      )}
      <ol className="space-y-3">
        {order.history.map((h, i) => (
          <li key={i} className="flex gap-3">
            <span aria-hidden="true" className="mt-1 h-3 w-3 rounded-full bg-secondary ring-4 ring-success-soft shrink-0" />
            <div>
              <p className="font-semibold">{ORDER_STATUS_LABELS[h.status]} <span className="text-xs font-normal text-charcoal/65">{new Date(h.at).toLocaleString("en-GB")}</span></p>
              <p className="text-sm text-charcoal/65">{h.note}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
export function Invoice({ order, real = false, printHref }: { order: OrderLike; real?: boolean; printHref?: string }) {
  const deliveryInTotal = order.deliveryFeeStatus === "charged" || order.deliveryFeeStatus === "free";
  const totalLabel = !real ? "Total (COD, demo)"
    : deliveryInTotal ? "Grand total (COD)"
    : "Total (COD, delivery to be confirmed)";
  return (
    <Card title={`${real ? "Invoice" : "Demo invoice"} — ${order.id}`} className="print:border-0 print:shadow-none">
      {real ? (
        <p className="text-sm text-charcoal/70 bg-warm border border-line rounded-xl px-4 py-2 mb-4">
          Cash on Delivery order. Delivery: {deliveryChargeLabel(order)}.
        </p>
      ) : (
        <p className="text-sm text-warning bg-warning-soft border border-warning-border rounded-xl px-4 py-2 mb-4">
          DEMO INVOICE — not a real tax invoice, no real order or payment.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 text-sm mb-5">
        <div><p className="font-bold">{real ? "PICKLOO" : "PICKLOO (demo)"}</p><p>Inaruwa-1, Sunsari, Nepal</p><p>+977 9716311232</p></div>
        <div><p className="font-bold">{real ? "Billed to" : "Billed to (demo)"}</p><p>{order.customerName}</p>
          <p>{order.address}, {order.locality}, {order.municipality || order.city}{order.ward ? ` Ward ${order.ward}` : ""}, {order.district}, {order.province}</p><p>{order.phone}</p></div>
      </div>
      <table className="w-full text-sm">
        <thead><tr className="text-left border-b border-charcoal/15">
          <th className="py-2">Item</th><th>Qty</th><th>Unit</th><th className="text-right">Line total</th></tr></thead>
        <tbody>{order.items.map((i) => (
          <tr key={i.productId} className="border-b border-line">
            <td className="py-2">{i.name} {i.weightGrams} gm
              {i.isPreorder && (
                <span className="ml-2 rounded-full bg-secondary-dark px-2 py-0.5 text-[11px] font-bold text-white">Pre-order</span>
              )}</td><td>{i.quantity}</td>
            <td>{formatNpr(i.unitPricePaisa)}</td>
            <td className="text-right font-semibold">{formatNpr(i.unitPricePaisa * i.quantity)}</td></tr>))}
        </tbody>
      </table>
      <dl className="mt-4 space-y-1.5 text-sm">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatNpr(order.subtotalPaisa)}</dd></div>
        {order.discountPaisa > 0 && <div className="flex justify-between"><dt>Coupon {order.couponCode}</dt><dd>−{formatNpr(order.discountPaisa)}</dd></div>}
        <div className="flex justify-between"><dt>Delivery</dt><dd>{deliveryChargeLabel(order)}</dd></div>
        <div className="flex justify-between font-extrabold text-base border-t border-charcoal/15 pt-2">
          <dt>{totalLabel}</dt><dd>{formatNpr(order.totalPaisa)}</dd></div>
      </dl>
      {real && printHref ? (
        <Link href={printHref} target="_blank" rel="noopener"
          className="print:hidden mt-5 inline-flex items-center gap-2 rounded-full border border-charcoal/25 font-semibold px-5 py-2.5 text-sm hover:border-primary-dark hover:text-primary-dark">
          <PrinterIcon className="h-4 w-4" /> Print bill
        </Link>
      ) : (
        <button type="button" onClick={() => window.print()}
          className="print:hidden mt-5 rounded-full border border-charcoal/25 font-semibold px-5 py-2.5 text-sm hover:border-primary-dark hover:text-primary-dark">
          {real ? "Print invoice" : "Print demo invoice"}
        </button>
      )}
    </Card>
  );
}
