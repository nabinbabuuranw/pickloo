"use client";
import { RealProductsPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import { formatNpr, nprToPaisa } from "@/lib/money";
import { uid, withAudit, type DemoProduct } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

const blank = { name: "", weightGrams: "250", price: "", originalPrice: "", stock: "0", categoryId: "" };
function DemoAdminProductsPage() {
  const { db, role, update } = useDemo();
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  function submit(e: FormEvent) {
    e.preventDefault();
    const price = Number(form.price), orig = Number(form.originalPrice || form.price);
    const weight = Number(form.weightGrams), stock = Number(form.stock);
    if (form.name.trim().length < 3 || !(price > 0) || !(weight > 0) || stock < 0)
      return setMsg("Enter name, positive weight/price and non-negative demo stock.");
    update((d) => {
      const categoryId = form.categoryId || d.categories[0]?.id || "";
      if (editing) {
        d.products = d.products.map((p) => p.id === editing ? { ...p, name: form.name.trim(),
          weightGrams: weight, pricePaisa: nprToPaisa(price), originalPricePaisa: nprToPaisa(orig), stock, categoryId } : p);
        withAudit(d, role, "product.update", `Edited demo product ${form.name}`);
      } else {
        const slug = form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + `-${weight} gm`;
        d.products.push({ id: uid("prod"), slug, name: form.name.trim(), weightGrams: weight,
          pricePaisa: nprToPaisa(price), originalPricePaisa: nprToPaisa(orig), categoryId,
          description: "Demo product — owner-confirmed description pending.", stock,
          published: false, lowStockThreshold: 5 });
        withAudit(d, role, "product.create", `Created unpublished demo product ${form.name}`);
      }
    });
    setForm(blank); setEditing(null); setMsg("Demo product saved locally. Storefront catalogue still uses the 3 brief products until Supabase connects.");
  }
  function edit(p: DemoProduct) {
    setEditing(p.id);
    setForm({ name: p.name, weightGrams: String(p.weightGrams), price: String(p.pricePaisa / 100),
      originalPrice: String(p.originalPricePaisa / 100), stock: String(p.stock), categoryId: p.categoryId });
  }
  return (
    <DashboardShell kind="admin" title="Products (demo)">
      <PermissionGate permission="products:write">
        <div className="grid gap-6 xl:grid-cols-[1fr_380px] items-start">
          <Card title={`Demo products (${db.products.length})`}>
            <div className="overflow-x-auto"><table className="w-full text-sm min-w-[620px]">
              <thead><tr className="text-left border-b border-charcoal/15"><th className="py-2">Product</th><th>Price (paisa stored)</th><th>Demo stock</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>{db.products.map((p) => (
                <tr key={p.id} className="border-b border-charcoal/10">
                  <td className="py-3"><strong>{p.name}</strong> {p.weightGrams} gm<br />
                    <span className="text-xs text-charcoal/65">/{p.slug}</span></td>
                  <td>{formatNpr(p.pricePaisa)} <span className="text-charcoal/50 line-through">{formatNpr(p.originalPricePaisa)}</span>
                    <br /><span className="text-xs text-charcoal/65">{p.pricePaisa} paisa</span></td>
                  <td>{p.stock}</td>
                  <td><Badge tone={p.published ? "green" : "amber"}>{p.published ? "Published (demo)" : "Unpublished"}</Badge></td>
                  <td><div className="flex flex-wrap gap-1.5 py-1">
                    <button className={btnGhost} onClick={() => edit(p)}>Edit</button>
                    <button className={btnGhost} onClick={() => update((d) => {
                      const x = d.products.find((y) => y.id === p.id); if (x) x.published = !x.published;
                      withAudit(d, role, "product.publish-toggle", `${p.name} → ${p.published ? "unpublished" : "published"} (demo)`);
                    })}>{p.published ? "Unpublish" : "Publish"}</button>
                    <button className={btnGhost} onClick={() => { if (window.confirm(`Delete demo product ${p.name}?`))
                      update((d) => { d.products = d.products.filter((y) => y.id !== p.id);
                        withAudit(d, role, "product.delete", `Deleted demo product ${p.name}`); }); }}>Delete</button>
                  </div></td>
                </tr>))}</tbody></table></div>
            <p className="text-xs text-charcoal/65 mt-4">Image upload needs Supabase Storage + real product photos from the owner; no fake imagery is added here.</p>
          </Card>
          <Card title={editing ? "Edit demo product" : "New demo product"}>
            <form onSubmit={submit} className="space-y-4" noValidate>
              <Field label="Name" htmlFor="name"><input id="name" className={inputClass} value={form.name} onChange={set("name")} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Weight (g)" htmlFor="weight"><input id="weight" type="number" min="1" className={inputClass} value={form.weightGrams} onChange={set("weightGrams")} /></Field>
                <Field label="Demo stock" htmlFor="stock"><input id="stock" type="number" min="0" className={inputClass} value={form.stock} onChange={set("stock")} /></Field>
                <Field label="Price (NPR)" htmlFor="price"><input id="price" type="number" min="1" step="0.01" className={inputClass} value={form.price} onChange={set("price")} /></Field>
                <Field label="Original price (NPR)" htmlFor="orig"><input id="orig" type="number" min="0" step="0.01" className={inputClass} value={form.originalPrice} onChange={set("originalPrice")} /></Field>
              </div>
              <Field label="Category" htmlFor="category"><select id="category" className={inputClass}
                value={form.categoryId || db.categories[0]?.id || ""} onChange={set("categoryId")}>
                {db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <div className="flex gap-2 items-center flex-wrap">
                <button className={btnPrimary} type="submit">{editing ? "Save" : "Create unpublished"}</button>
                {editing && <button type="button" className={btnGhost} onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}
              </div>
              {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}
            </form>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function AdminProductsPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealProductsPage /> : <DemoAdminProductsPage />;
}
