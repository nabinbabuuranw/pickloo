"use client";
import { RealNotWiredPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import { uid, withAudit } from "@/lib/demo-db";

function DemoPromotionsPage() {
  const { db, role, update } = useDemo();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [msg, setMsg] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (title.trim().length < 4 || description.trim().length < 10)
      return setMsg("Title 4+ and description 10+ characters.");
    update((d) => {
      d.promotions.unshift({ id: uid("promo"), title: title.trim(), description: description.trim(), active: false });
      withAudit(d, role, "promotion.create", title.trim());
    });
    setTitle(""); setDescription("");
    setMsg("Demo promotion saved inactive. Owner must confirm any real offer before activation/publishing.");
  }
  return (
    <DashboardShell kind="admin" title="Promotions (demo)">
      <PermissionGate permission="promotions:write">
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          <Card title="Demo promotions">
            <ul className="space-y-3">{db.promotions.map((p) => (
              <li key={p.id} className="border border-charcoal/10 rounded-2xl p-4">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <p className="font-bold">{p.title}</p>
                  <Badge tone={p.active ? "green" : "amber"}>{p.active ? "Active (demo)" : "Inactive"}</Badge></div>
                <p className="text-sm text-charcoal/65 mt-1">{p.description}</p>
                <div className="flex gap-2 mt-3">
                  <button className={btnGhost} onClick={() => update((d) => {
                    const x = d.promotions.find((y) => y.id === p.id); if (x) x.active = !x.active;
                    withAudit(d, role, "promotion.toggle", p.title); })}>{p.active ? "Deactivate" : "Activate (demo)"}</button>
                  <button className={btnGhost} onClick={() => update((d) => {
                    d.promotions = d.promotions.filter((y) => y.id !== p.id);
                    withAudit(d, role, "promotion.delete", p.title); })}>Delete</button>
                </div>
              </li>))}</ul>
            <p className="text-xs text-charcoal/55 mt-4">Activating here does not publish anything on the storefront — real offers need owner confirmation.</p>
          </Card>
          <Card title="New demo promotion">
            <form onSubmit={submit} className="space-y-4" noValidate>
              <Field label="Title" htmlFor="title"><input id="title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
              <Field label="Description" htmlFor="description"><textarea id="description" rows={3} className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
              <div className="flex gap-3 items-center flex-wrap"><button className={btnPrimary} type="submit">Save inactive</button>
                {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}</div>
            </form>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function PromotionsPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <RealNotWiredPage title="Promotions" />
    : <DemoPromotionsPage />;
}
