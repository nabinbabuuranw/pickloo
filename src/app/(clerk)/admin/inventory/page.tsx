"use client";
import { RealInventoryPage } from "@/components/admin-inventory";
import { useBackend } from "@/components/use-backend";
import { useState } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { inputClass } from "@/components/ui";
import { adjustStock, withAudit } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoInventoryPage() {
  const { db, role, update } = useDemo();
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  function adjust(productId: string, sign: 1 | -1) {
    const amount = Math.abs(Math.floor(Number(amounts[productId] ?? "1")));
    if (!amount) return setMsg("Enter a whole-number quantity.");
    update((d) => {
      const next = adjustStock(d, productId, sign * amount,
        reasons[productId]?.trim() || "Demo manual adjustment", `Demo ${role}`);
      Object.assign(d, next);
      withAudit(d, role, "inventory.adjust", `${productId} ${sign > 0 ? "+" : "−"}${amount} (demo)`);
    });
    setMsg("Demo stock adjusted and logged. Real stock needs owner counts + Supabase.");
  }
  return (
    <DashboardShell kind="admin" title="Inventory (demo)">
      <PermissionGate permission="inventory:write">
        <div className="space-y-6">
          <Card title="Demo stock levels">
            {msg && <p role="status" className="text-sm mb-4 text-charcoal/70">{msg}</p>}
            <div className="space-y-3">{db.products.map((p) => (
              <article key={p.id} className="border border-charcoal/10 rounded-2xl p-4">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <p className="font-bold">{p.name} {p.weightGrams} gm</p>
                  <div className="flex gap-2 items-center">
                    <Badge tone={p.stock === 0 ? "red" : p.stock <= p.lowStockThreshold ? "amber" : "green"}>
                      {p.stock === 0 ? "Out of stock (demo)" : `Demo stock ${p.stock}`}</Badge>
                    <span className="text-xs text-charcoal/65">threshold {p.lowStockThreshold}</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 mt-3 items-center">
                  <label className="text-sm">Qty
                    <input aria-label={`Adjustment quantity for ${p.name}`} type="number" min="1"
                      className={`${inputClass} w-24 ml-2 inline-block`} value={amounts[p.id] ?? "1"}
                      onChange={(e) => setAmounts({ ...amounts, [p.id]: e.target.value })} /></label>
                  <label className="text-sm flex-1 min-w-44">Reason
                    <input aria-label={`Adjustment reason for ${p.name}`} className={`${inputClass} ml-2 inline-block w-auto`}
                      placeholder="Demo reason" value={reasons[p.id] ?? ""}
                      onChange={(e) => setReasons({ ...reasons, [p.id]: e.target.value })} /></label>
                  <button className={btnGhost} onClick={() => adjust(p.id, 1)}>+ Add stock</button>
                  <button className={btnGhost} onClick={() => adjust(p.id, -1)}>− Remove stock</button>
                </div>
              </article>))}</div>
          </Card>
          <Card title="Demo inventory history">
            {db.inventoryLogs.length === 0 ? <p className="text-charcoal/65">No demo adjustments logged.</p> : (
              <ul className="space-y-2 text-sm">{db.inventoryLogs.slice(0, 20).map((l) => (
                <li key={l.id} className="flex flex-wrap justify-between gap-2 border-b border-charcoal/10 pb-2">
                  <span><strong>{db.products.find((p) => p.id === l.productId)?.name ?? l.productId}</strong>{" "}
                    {l.change > 0 ? "+" : ""}{l.change} — {l.reason}</span>
                  <span className="text-charcoal/65">{l.actor} · {new Date(l.createdAt).toLocaleString("en-GB")}</span>
                </li>))}</ul>
            )}
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function InventoryPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealInventoryPage /> : <DemoInventoryPage />;
}
