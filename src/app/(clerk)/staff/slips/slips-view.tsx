"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { PackingSlip, RiderSlip } from "@/components/staff-slips";
import type { StaffOrder } from "@/lib/staff-types";

export function SlipsView({ ids, type }: { ids: string; type: "rider" | "packing" }) {
  const [orders, setOrders] = useState<StaffOrder[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const list = ids.split(",").map((s) => s.trim()).filter(Boolean);
    if (list.length === 0) { setOrders([]); return; }
    fetch(`/api/staff/orders?ids=${encodeURIComponent(list.join(","))}`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? "Could not load these orders.");
        return (body.orders ?? []) as StaffOrder[];
      })
      .then((rows) => setOrders(
        list.map((id) => rows.find((o) => o.id === id))
          .filter((o): o is StaffOrder => Boolean(o))))
      .catch((e) => setError(
        e instanceof Error ? e.message : "Could not load these orders."));
  }, [ids]);

  return (
    <main className="slips-page">
      <div className="slips-toolbar no-print">
        <Link href="/staff" className="slips-btn">Back to queue</Link>
        <span className="slips-btn" aria-hidden="true">{orders?.length ?? 0} slip(s)</span>
        <button type="button" className="slips-btn slips-btn--primary"
          onClick={() => window.print()} disabled={!orders?.length}>
          Print {type === "packing" ? "packing slips" : "rider slips"}
        </button>
      </div>
      {error ? <p className="slips-btn" role="alert">{error}</p>
        : !orders ? <p className="slips-btn">Loading</p>
        : <div className="slips-sheet">
            {orders.map((o) => type === "packing"
              ? <PackingSlip key={o.id} order={o} />
              : <RiderSlip key={o.id} order={o} />)}
          </div>}
    </main>
  );
}
