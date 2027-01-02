import { SITE } from "@/lib/site";
import { formatNpr } from "@/lib/money";
import type { RealOrder } from "@/lib/orders-shared";

export type BillFormat = "a4" | "a5" | "thermal";

const NP_TIME = "Asia/Kathmandu";

/** A missing value prints as a dash, never as a blank gap or an invented value. */
const dash = (v?: string | null) => (v && v.trim() ? v : "—");

function when(iso: string) {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: NP_TIME }),
    time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: NP_TIME }),
  };
}

export function billNo(orderId: string): string {
  return `INV-${orderId}`;
}

function addressLine(order: RealOrder): string {
  const parts = [order.address, order.locality, order.municipality || order.city,
    order.ward ? `Ward ${order.ward}` : "", order.district, order.province];
  const text = parts.map((p) => (p ?? "").trim()).filter(Boolean).join(", ");
  return text || "—";
}

function deliveryRow(order: RealOrder): { amount: string; note: string } {
  const where = (order.deliveryAreaName || order.deliveryZoneName || "").trim();
  if (order.deliveryFeeStatus === "free") return { amount: "Free", note: where };
  if (order.deliveryFeeStatus === "charged") return { amount: formatNpr(order.deliveryPaisa ?? 0), note: where };
  return { amount: "To be confirmed", note: where };
}

function dispatchNote(order: RealOrder): string | null {
  const dated = order.items
    .map((i) => i.preorderDispatchDate)
    .filter((d): d is string => Boolean(d))
    .sort();
  const anyPreorder = Boolean(order.hasPreorder) || order.items.some((i) => i.isPreorder);
  if (!anyPreorder && dated.length === 0) return null;
  if (dated.length === 0) return "This order contains pre-order items. We will call you with the dispatch date.";
  return `This order contains pre-order items, dispatching from ${when(dated[0]).date}. We will call you to confirm.`;
}

export function PrinterIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 9V3h10v6" />
      <path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
      <path d="M7 14h10v7H7z" />
    </svg>
  );
}

export function Bill({ order, format = "a4", foodLicenceNo, supportHours }: {
  order: RealOrder; format?: BillFormat;
  /** Owner setup value; empty/undefined hides the line. */
  foodLicenceNo?: string; supportHours?: string;
}) {
  const stamp = when(order.createdAt);
  const delivery = deliveryRow(order);
  const dispatch = dispatchNote(order);
  const isCod = order.paymentMethod === "cod";
  const licence: string = foodLicenceNo?.trim() || SITE.foodLicenceNo;
  const deliveryInTotal = order.deliveryFeeStatus === "charged" || order.deliveryFeeStatus === "free";
  const totalLabel = deliveryInTotal ? "Grand total" : "Total (delivery to be confirmed)";
  const collect = isCod
    ? order.deliveryFeeStatus === "phone" || !order.deliveryFeeStatus
      ? `${formatNpr(order.totalPaisa)} + delivery`
      : formatNpr(order.totalPaisa)
    : "";

  return (
    <article className={`bill bill--${format}`}>
      <header className="bill-head">
        <div>
          <p className="bill-shop">{SITE.name}</p>
          <p className="bill-muted">{SITE.location}</p>
          <p className="bill-muted">{SITE.phoneDisplay}</p>
          {licence ? <p className="bill-muted">Food licence no. {licence}</p> : null}
        </div>
        <div className="bill-meta">
          <p className="bill-doc">{format === "thermal" ? "RECEIPT" : "INVOICE"}</p>
          <p className="bill-muted">Bill no. {billNo(order.id)}</p>
          <p className="bill-muted">{stamp.date}, {stamp.time}</p>
          <p className="bill-muted">Order {order.id}</p>
        </div>
      </header>

      <section className="bill-parties">
        <div>
          <p className="bill-label">Deliver to</p>
          <p className="bill-name">{dash(order.customerName)}</p>
          <p>{addressLine(order)}</p>
          <p className="bill-phone">{dash(order.phone)}</p>
          {order.instructions?.trim() ? <p className="bill-muted">Note: {order.instructions}</p> : null}
        </div>
        <div>
          <p className="bill-label">Payment</p>
          <p>{isCod ? "Cash on Delivery" : `${order.paymentMethod.toUpperCase()} (${order.paymentStatus})`}</p>
          <p className="bill-muted">Order status: {order.status}</p>
          {delivery.note ? <p className="bill-muted">Delivery area: {delivery.note}</p> : null}
        </div>
      </section>

      <table className="bill-items">
        <thead>
          <tr>
            <th className="c-item">Item</th>
            <th className="c-qty">Qty</th>
            <th className="c-rate">Rate</th>
            <th className="c-amt">Amount</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i, idx) => (
            <tr key={`${i.productId}-${idx}`}>
              <td className="c-item">
                {i.name} <span className="bill-muted">{i.weightGrams} gm</span>
                {i.isPreorder ? <span className="bill-tag">PRE-ORDER</span> : null}
              </td>
              <td className="c-qty">{i.quantity}</td>
              <td className="c-rate">{formatNpr(i.unitPricePaisa)}</td>
              <td className="c-amt">{formatNpr(i.unitPricePaisa * i.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="bill-totals">
        <div><dt>Subtotal</dt><dd>{formatNpr(order.subtotalPaisa)}</dd></div>
        {order.discountPaisa > 0 ? (
          <div><dt>Coupon {dash(order.couponCode)}</dt><dd>-{formatNpr(order.discountPaisa)}</dd></div>
        ) : null}
        <div>
          <dt>Delivery{delivery.note ? ` (${delivery.note})` : ""}</dt>
          <dd>{delivery.amount}</dd>
        </div>
        <div className="bill-grand"><dt>{totalLabel}</dt><dd>{formatNpr(order.totalPaisa)}</dd></div>
      </dl>

      {isCod ? <p className="bill-collect">Amount to collect: {collect}</p> : null}
      {dispatch ? <p className="bill-note">{dispatch}</p> : null}

      <footer className="bill-foot">
        <p>Thank you for ordering from {SITE.name}.</p>
        <p className="bill-muted">Questions? Call or WhatsApp {SITE.phoneDisplay}.{supportHours?.trim() ? ` Support hours: ${supportHours.trim()}.` : ""}</p>
        {format !== "thermal" ? <p className="bill-muted">Computer-generated bill. No signature required.</p> : null}
      </footer>
    </article>
  );
}
