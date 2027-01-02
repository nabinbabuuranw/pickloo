"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bill, PrinterIcon, type BillFormat } from "@/components/bill";
import type { RealOrder } from "@/lib/orders-shared";

const FORMATS: { id: BillFormat; label: string }[] = [
  { id: "a4", label: "A4 invoice" },
  { id: "a5", label: "A5 invoice" },
  { id: "thermal", label: "80mm receipt" },
];

export function BillPrintView({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<RealOrder | null>(null);
  const [setup, setSetup] = useState<{ foodLicenceNo: string; supportHours: string }>(
    { foodLicenceNo: "", supportHours: "" });
  const [error, setError] = useState("");
  const [format, setFormat] = useState<BillFormat>(() => {
    if (typeof window === "undefined") return "a4";
    const q = new URLSearchParams(window.location.search).get("format");
    return q === "thermal" || q === "a5" ? q : "a4";
  });

  useEffect(() => {
    let alive = true;
    fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? "Could not load this order.");
        return body.order as RealOrder;
      })
      .then((o) => { if (alive) setOrder(o); })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : "Could not load this order."); });
    // Owner setup values for the bill header/footer; failure hides them.
    fetch("/api/admin/setup")
      .then(async (res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (alive && body?.values) setSetup({
          foodLicenceNo: body.values.foodLicenceNo ?? "",
          supportHours: body.values.supportHours ?? "",
        });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [orderId]);

  return (
    <main className="bill-page">
      <div className="bill-toolbar no-print">
        <Link href="/admin/orders" className="bill-btn">Back to orders</Link>
        <div className="bill-formats" role="group" aria-label="Bill format">
          {FORMATS.map((f) => (
            <button key={f.id} type="button" onClick={() => setFormat(f.id)}
              aria-pressed={format === f.id}
              className={`bill-btn ${format === f.id ? "bill-btn--on" : ""}`}>
              {f.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => window.print()} disabled={!order}
          className="bill-btn bill-btn--primary">
          <PrinterIcon className="mr-1.5 inline h-4 w-4" /> Print
        </button>
      </div>
      {error ? <p className="bill-error" role="alert">{error}</p>
        : !order ? <p className="bill-error">Loading bill…</p>
        : <div className="bill-viewport"><Bill order={order} format={format}
            foodLicenceNo={setup.foodLicenceNo} supportHours={setup.supportHours} /></div>}
    </main>
  );
}
