"use client";
import { RealDeliveryPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import { formatNpr, nprToPaisa } from "@/lib/money";
import { uid, withAudit } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoDeliveryPage() {
  const { db, role, update } = useDemo();
  const [name, setName] = useState("");
  const [areas, setAreas] = useState("");
  const [fees, setFees] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 3 || areas.trim().length < 3) return setMsg("Zone name and areas are required.");
    update((d) => {
      d.deliveryZones.push({ id: uid("zone"), name: name.trim(), areas: areas.trim(), feePaisa: null, active: false });
      withAudit(d, role, "delivery.zone-create", name.trim());
    });
    setName(""); setAreas("");
    setMsg("Demo zone created with fee pending owner confirmation (no fee invented).");
  }
  return (
    <DashboardShell kind="admin" title="Delivery Zones (demo)">
      <PermissionGate permission="delivery:write">
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          <Card title="Demo delivery zones — fees pending owner">
            <p className="text-sm text-charcoal/65 mb-4">No delivery fee or free-delivery threshold is verified yet.
            Leave fees empty until the owner confirms them; checkout shows “to be confirmed” meanwhile.</p>
            <ul className="space-y-3">{db.deliveryZones.map((z) => (
              <li key={z.id} className="border border-charcoal/10 rounded-2xl p-4">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <p className="font-bold">{z.name}</p>
                  <Badge tone={z.active ? "green" : "amber"}>{z.active ? "Active (demo)" : "Inactive"}</Badge></div>
                <p className="text-sm text-charcoal/65 mt-1">{z.areas}</p>
                <p className="text-sm mt-1">Fee: <strong>{z.feePaisa === null ? "Pending owner confirmation" : `${formatNpr(z.feePaisa)} (demo-entered)`}</strong></p>
                <div className="flex flex-wrap gap-2 mt-3 items-center">
                  <label className="text-sm">Fee NPR
                    <input aria-label={`Fee for ${z.name}`} type="number" min="0" placeholder="Pending"
                      className={`${inputClass} w-28 ml-2 inline-block`} value={fees[z.id] ?? ""}
                      onChange={(e) => setFees({ ...fees, [z.id]: e.target.value })} /></label>
                  <button className={btnGhost} onClick={() => {
                    const v = fees[z.id]?.trim();
                    update((d) => {
                      const x = d.deliveryZones.find((y) => y.id === z.id);
                      if (x) x.feePaisa = v ? nprToPaisa(Math.max(0, Number(v) || 0)) : null;
                      withAudit(d, role, "delivery.fee", `${z.name} fee ${v || "cleared to pending"} (demo)`);
                    }); setMsg("Demo fee updated locally only."); }}>Save fee</button>
                  <button className={btnGhost} onClick={() => update((d) => {
                    const x = d.deliveryZones.find((y) => y.id === z.id); if (x) x.active = !x.active;
                    withAudit(d, role, "delivery.toggle", z.name); })}>{z.active ? "Deactivate" : "Activate"}</button>
                  <button className={btnGhost} onClick={() => update((d) => {
                    d.deliveryZones = d.deliveryZones.filter((y) => y.id !== z.id);
                    withAudit(d, role, "delivery.delete", z.name); })}>Delete</button>
                </div>
              </li>))}</ul>
            {msg && <p role="status" className="text-sm mt-4 text-charcoal/70">{msg}</p>}
          </Card>
          <Card title="New demo zone">
            <form onSubmit={submit} className="space-y-4" noValidate>
              <Field label="Zone name" htmlFor="name"><input id="name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Areas covered" htmlFor="areas"><textarea id="areas" rows={3} className={inputClass} value={areas} onChange={(e) => setAreas(e.target.value)} /></Field>
              <button className={btnPrimary} type="submit">Create zone (fee pending)</button>
            </form>
            <p className="text-xs text-charcoal/55 mt-4">Assigned delivery staff, tracking references and failed-delivery records need real orders + Supabase; demo orders carry status history instead.</p>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function DeliveryPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealDeliveryPage /> : <DemoDeliveryPage />;
}
