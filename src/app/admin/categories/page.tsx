"use client";
import { RealCategoriesPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import { uid, withAudit } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoAdminCategoriesPage() {
  const { db, role, update } = useDemo();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [msg, setMsg] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 3) return setMsg("Category name needs 3+ characters.");
    update((d) => {
      d.categories.push({ id: uid("cat"), slug: name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name: name.trim(), description: description.trim(), published: false });
      withAudit(d, role, "category.create", `Created demo category ${name.trim()}`);
    });
    setName(""); setDescription(""); setMsg("Demo category created (unpublished).");
  }
  return (
    <DashboardShell kind="admin" title="Categories (demo)">
      <PermissionGate permission="categories:write">
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          <Card title="Demo categories">
            <ul className="space-y-3">{db.categories.map((c) => (
              <li key={c.id} className="border border-charcoal/10 rounded-2xl p-4">
                <div className="flex gap-2 items-center flex-wrap"><p className="font-bold">{c.name}</p>
                  <Badge tone={c.published ? "green" : "amber"}>{c.published ? "Published" : "Unpublished"}</Badge>
                  <span className="text-xs text-charcoal/55">/{c.slug} · {db.products.filter((p) => p.categoryId === c.id).length} demo product(s)</span></div>
                <p className="text-sm text-charcoal/65 mt-1">{c.description}</p>
                <div className="flex gap-2 mt-3">
                  <button className={btnGhost} onClick={() => update((d) => {
                    const x = d.categories.find((y) => y.id === c.id); if (x) x.published = !x.published;
                    withAudit(d, role, "category.publish-toggle", c.name); })}>
                    {c.published ? "Unpublish" : "Publish"}</button>
                  <button className={btnGhost} disabled={db.products.some((p) => p.categoryId === c.id)}
                    title={db.products.some((p) => p.categoryId === c.id) ? "Category has demo products" : "Delete"}
                    onClick={() => update((d) => { d.categories = d.categories.filter((y) => y.id !== c.id);
                      withAudit(d, role, "category.delete", c.name); })}>Delete</button>
                </div>
              </li>))}</ul>
          </Card>
          <Card title="New demo category">
            <form onSubmit={submit} className="space-y-4" noValidate>
              <Field label="Name" htmlFor="name"><input id="name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Description" htmlFor="description"><textarea id="description" rows={3} className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
              <div className="flex gap-3 items-center"><button className={btnPrimary} type="submit">Create category</button>
                {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}</div>
            </form>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function AdminCategoriesPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealCategoriesPage /> : <DemoAdminCategoriesPage />;
}
