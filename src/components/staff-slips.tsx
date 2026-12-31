import { SITE } from "@/lib/site";
import { formatNpr } from "@/lib/money";
import type { StaffOrder } from "@/lib/staff-types";

const NP = "Asia/Kathmandu";
const dash = (v?: string | null) => (v && v.trim() ? v : "—");

function address(o: StaffOrder) {
  const parts = [o.address, o.locality, o.municipality,
    o.ward ? `Ward ${o.ward}` : "", o.district, o.province];
  return parts.map((p) => (p ?? "").trim()).filter(Boolean).join(", ") || "—";
}
function stamp(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: NP })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: NP })}`;
}

export function RiderSlip({ order }: { order: StaffOrder }) {
  return (
    <article className="slip slip--rider">
      <header>
        <p className="slip-shop">{SITE.name}</p>
        <p className="slip-muted">{SITE.location} · {SITE.phoneDisplay}</p>
        <p className="slip-doc">DELIVERY SLIP</p>
      </header>
      <p className="slip-order">{order.id}</p>
      <p className="slip-muted">{stamp(order.createdAt)}</p>
      <section className="slip-block">
        <p className="slip-label">Deliver to</p>
        <p className="slip-name">{dash(order.customerName)}</p>
        <p>{address(order)}</p>
        <p className="slip-phone">{dash(order.phone)}</p>
        {order.areaName ? <p className="slip-muted">Area: {order.areaName}</p> : null}
        {order.instructions ? <p className="slip-muted">Note: {order.instructions}</p> : null}
      </section>
      <ul className="slip-items">
        {order.items.map((i) => (
          <li key={i.lineKey}><span>{i.quantity} × {i.name} {i.weightGrams} gm</span></li>
        ))}
      </ul>
      <p className="slip-collect">
        {order.paymentMethod === "cod"
          ? `Collect: ${formatNpr(order.totalPaisa)}`
          : `Paid online: ${order.paymentMethod.toUpperCase()}`}
      </p>
      <p className="slip-muted slip-foot">Signature: ____________________</p>
    </article>
  );
}

export function PackingSlip({ order }: { order: StaffOrder }) {
  return (
    <article className="slip slip--packing">
      <header>
        <p className="slip-shop">{SITE.name}</p>
        <p className="slip-doc">PACKING SLIP</p>
        <p className="slip-muted">{order.id} · {stamp(order.createdAt)}</p>
      </header>
      <section className="slip-block">
        <p className="slip-label">Ship to</p>
        <p className="slip-name">{dash(order.customerName)}</p>
        <p>{address(order)}</p>
        <p className="slip-phone">{dash(order.phone)}</p>
        {order.instructions ? <p className="slip-muted">Note: {order.instructions}</p> : null}
      </section>
      <table className="slip-table">
        <thead><tr><th>Item</th><th className="c-qty">Qty</th><th className="c-tick">Packed</th></tr></thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.lineKey}>
              <td>{i.name} {i.weightGrams} gm</td>
              <td className="c-qty">{i.quantity}</td>
              <td className="c-tick">[ ]</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="slip-muted slip-foot">Packed by: ____________  Checked by: ____________</p>
    </article>
  );
}
