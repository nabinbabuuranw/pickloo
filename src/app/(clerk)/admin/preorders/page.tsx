"use client";

import { useCallback, useEffect, useState } from "react";
import { useBackend } from "@/components/use-backend";
import { Badge, btnPrimary, Card, DashboardShell } from "@/components/dashboard";
import { formatPreorderDate } from "@/lib/preorder";
import type { PreorderLine } from "@/lib/server/stock";
import { PanelSkeleton } from "@/components/delayed-skeleton";

/**
 * Admin pre-order queue. Stock is allocated exactly once per line
 * when the batch arrives — the button is safe to tap twice, the
 * server refuses a second deduction. Pre-orders are COD only.
 */
export default function AdminPreordersPage() {
  const backend = useBackend();
  const [lines, setLines] = useState<PreorderLine[] | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/preorders");
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Could not load pre-orders.");
      setLines(body.preorders ?? []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load pre-orders.");
    }
  }, []);

  useEffect(() => {
    if (backend.dbConfigured) void load();
  }, [backend.dbConfigured, load]);

  async function allocate(itemId: number) {
    setBusyId(itemId);
    setMsg("");
    try {
      const res = await fetch("/api/admin/preorders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Allocation failed.");
      setMsg(body.alreadyAllocated
        ? "Already allocated — stock was deducted exactly once, nothing changed."
        : `Stock allocated for order ${body.orderId}. ${body.stockAfter} left in stock.`);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Allocation failed.");
    } finally {
      setBusyId(null);
    }
  }

  if (backend.loading)
    return <DashboardShell kind="admin" title="Pre-orders" real><Card><PanelSkeleton /></Card></DashboardShell>;
  if (!backend.dbConfigured)
    return (
      <DashboardShell kind="admin" title="Pre-orders" real>
        <Card>
          <p className="font-bold">Pre-orders need the real database.</p>
          <p className="mt-1 text-sm text-charcoal/65">
            Enable pre-orders per product in Admin → Products once the
            database is connected; the queue will appear here.
          </p>
        </Card>
      </DashboardShell>
    );

  const pending = (lines ?? []).filter((l) => !l.allocated);
  const allocated = (lines ?? []).filter((l) => l.allocated);
  const renderLine = (l: PreorderLine) => {
    const canAllocate = !l.allocated
      && !["cancelled", "refunded", "returned"].includes(l.orderStatus)
      && l.productStock !== null && l.productStock >= l.quantity;
    return (
      <li key={l.itemId} className="py-4 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-bold">
            {l.name} {l.weightGrams} gm × {l.quantity}{" "}
            {l.allocated
              ? <Badge tone="green">Allocated</Badge>
              : <Badge tone="amber">Awaiting stock</Badge>}
          </p>
          <p className="text-sm text-charcoal/65">
            Order {l.orderId} ({l.orderStatus}) · {l.customerName} · {l.phone}
            {l.dispatchDate
              ? ` · dispatch by ${formatPreorderDate(l.dispatchDate)}`
              : " · no dispatch date set"}
            {" · stock now: "}
            {l.productStock === null ? "unknown (not counted)" : l.productStock}
          </p>
          {!l.allocated && l.productStock !== null && l.productStock < l.quantity && (
            <p role="alert" className="mt-1 text-xs font-semibold text-primary-dark">
              Not enough stock to allocate yet — restock {l.quantity - l.productStock} more jar(s) first.
            </p>
          )}
          {!l.allocated && l.productStock === null && (
            <p role="alert" className="mt-1 text-xs font-semibold text-primary-dark">
              Stock is not counted yet — set the count in Inventory, then allocate.
            </p>
          )}
        </div>
        {!l.allocated && (
          <button
            type="button"
            className={btnPrimary}
            disabled={!canAllocate || busyId === l.itemId}
            onClick={() => allocate(l.itemId)}
          >
            {busyId === l.itemId ? "Allocating…" : "Allocate stock"}
          </button>
        )}
      </li>
    );
  };

  return (
    <DashboardShell kind="admin" title="Pre-orders" real>
      <div className="space-y-6">
        {error && <p role="alert" className="text-primary-dark">{error}</p>}
        {msg && <p role="status" className="text-sm font-semibold text-charcoal">{msg}</p>}
        <Card title={`Awaiting stock (${pending.length})`}>
          {lines === null
            ? <PanelSkeleton />
            : pending.length === 0
              ? <p className="text-charcoal/65">No pre-orders waiting. Enable pre-orders on an out-of-stock product in Admin → Products and new pre-orders will queue here.</p>
              : <ul className="divide-y divide-line">{pending.map(renderLine)}</ul>}
        </Card>
        {allocated.length > 0 && (
          <Card title={`Allocated (${allocated.length})`}>
            <ul className="divide-y divide-line">{allocated.map(renderLine)}</ul>
          </Card>
        )}
        <p className="text-xs text-charcoal/65">
          Allocation deducts stock exactly once per line (ledger movement
          “Pre-order allocation”). Pre-orders are Cash on Delivery only.
        </p>
      </div>
    </DashboardShell>
  );
}
