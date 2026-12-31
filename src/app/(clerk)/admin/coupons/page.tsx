"use client";
import { RealCouponsPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import { formatNpr, nprToPaisa } from "@/lib/money";
import { uid, withAudit, type CouponScope } from "@/lib/demo-db";
import { CATEGORIES, PRODUCTS } from "@/lib/products";
import { useCatalogueProducts } from "@/components/admin-real";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoCouponsPage() {
  const { db, role, update } = useDemo();
  // Scope picker options come from /api/products (DB catalogue when
  // configured); code catalogue is only the offline fallback.
  const catalogue = useCatalogueProducts();
  const pickerProducts = catalogue.length ? catalogue : PRODUCTS;
  const [code, setCode] = useState("");
  const [type, setType] = useState<"percent" | "fixed">("percent");
  const [value, setValue] = useState("10");
  const [minSubtotal, setMinSubtotal] = useState("500");
  const [expiresAt, setExpiresAt] = useState("2027-12-31");
  const [startsAt, setStartsAt] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [perCustomerLimit, setPerCustomerLimit] = useState("");
  const [scopeType, setScopeType] = useState<CouponScope>("all");
  const [scopeId, setScopeId] = useState("");
  const [msg, setMsg] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    const v = Number(value);
    if (!/^[A-Z0-9-]{3,24}$/.test(clean) || !(v > 0) || (type === "percent" && v > 100))
      return setMsg("Code: 3–24 letters/numbers/dashes. Value must be positive (percent max 100).");
    if (db.coupons.some((c) => c.code === clean)) return setMsg("That demo coupon code already exists.");
    const limit = (v: string) => v.trim() === "" ? null : Number(v);
    const usage = limit(usageLimit), perCustomer = limit(perCustomerLimit);
    if ((usage !== null && !(usage > 0)) || (perCustomer !== null && !(perCustomer > 0)))
      return setMsg("Usage limits must be positive numbers or blank for unlimited.");
    if (scopeType !== "all" && !scopeId) return setMsg("Pick a category/product for the coupon scope.");
    update((d) => {
      d.coupons.unshift({ id: uid("coupon"), code: clean, type,
        value: type === "fixed" ? nprToPaisa(v) : v,
        minSubtotalPaisa: nprToPaisa(Math.max(0, Number(minSubtotal) || 0)),
        active: true, startsAt, expiresAt, usageLimit: usage,
        perCustomerLimit: perCustomer, scopeType, scopeId: scopeType === "all" ? "" : scopeId });
      withAudit(d, role, "coupon.create", `${clean} (demo)`);
    });
    setCode(""); setMsg(`Demo coupon ${clean} created — try it in cart/checkout.`);
  }
  return (
    <DashboardShell kind="admin" title="Coupons (demo)">
      <PermissionGate permission="coupons:write">
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          <Card title="Demo coupons">
            <p className="text-sm text-charcoal/65 mb-4">Coupons validate in cart + checkout. No coupon is seeded — create one only when the owner confirms an offer.</p>
            <ul className="space-y-3">{db.coupons.map((c) => (
              <li key={c.id} className="border border-charcoal/10 rounded-2xl p-4">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <p className="font-extrabold tracking-wide">{c.code}</p>
                  <Badge tone={c.active ? "green" : "amber"}>{c.active ? "Active" : "Inactive"}</Badge></div>
                <p className="text-sm text-charcoal/65 mt-1">
                  {c.type === "percent" ? `${c.value}% off` : `${formatNpr(c.value)} off`} ·
                  min subtotal {formatNpr(c.minSubtotalPaisa)}
                  {c.startsAt && ` · from ${c.startsAt}`} · expires {c.expiresAt}
                  {" · "}scope {c.scopeType === "all" ? "all products" : `${c.scopeType}: ${c.scopeId}`}
                  {" · "}used {db.couponUsages.filter((u) => u.couponId === c.id).length}
                  {c.usageLimit !== null && `/${c.usageLimit}`}
                  {c.perCustomerLimit !== null && ` · max ${c.perCustomerLimit}/customer`}</p>
                <div className="flex gap-2 mt-3">
                  <button className={btnGhost} onClick={() => update((d) => {
                    const x = d.coupons.find((y) => y.id === c.id); if (x) x.active = !x.active;
                    withAudit(d, role, "coupon.toggle", c.code); })}>{c.active ? "Deactivate" : "Activate"}</button>
                  <button className={btnGhost} onClick={() => update((d) => {
                    d.coupons = d.coupons.filter((y) => y.id !== c.id);
                    withAudit(d, role, "coupon.delete", c.code); })}>Delete</button>
                </div>
              </li>))}</ul>
          </Card>
          <Card title="New demo coupon">
            <form onSubmit={submit} className="space-y-4" noValidate>
              <Field label="Code" htmlFor="code"><input id="code" className={inputClass} value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Type" htmlFor="type"><select id="type" className={inputClass} value={type}
                  onChange={(e) => setType(e.target.value as "percent" | "fixed")}>
                  <option value="percent">Percent %</option><option value="fixed">Fixed NPR</option></select></Field>
                <Field label="Value" htmlFor="value"><input id="value" type="number" min="1" className={inputClass}
                  value={value} onChange={(e) => setValue(e.target.value)} /></Field>
                <Field label="Min subtotal (NPR)" htmlFor="min"><input id="min" type="number" min="0" className={inputClass}
                  value={minSubtotal} onChange={(e) => setMinSubtotal(e.target.value)} /></Field>
                <Field label="Expires" htmlFor="expires"><input id="expires" type="date" className={inputClass}
                  value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></Field>
                <Field label="Starts (optional)" htmlFor="starts"><input id="starts" type="date" className={inputClass}
                  value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></Field>
                <Field label="Usage limit (blank = ∞)" htmlFor="usageLimit"><input id="usageLimit" type="number" min="1" className={inputClass}
                  value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} /></Field>
                <Field label="Per-customer limit (blank = ∞)" htmlFor="perCustomer"><input id="perCustomer" type="number" min="1" className={inputClass}
                  value={perCustomerLimit} onChange={(e) => setPerCustomerLimit(e.target.value)} /></Field>
                <Field label="Scope" htmlFor="scopeType"><select id="scopeType" className={inputClass} value={scopeType}
                  onChange={(e) => { setScopeType(e.target.value as CouponScope); setScopeId(""); }}>
                  <option value="all">All products</option>
                  <option value="category">Category</option>
                  <option value="product">Product</option></select></Field>
                {scopeType !== "all" && (
                  <Field label={scopeType === "category" ? "Category" : "Product"} htmlFor="scopeId">
                    <select id="scopeId" className={inputClass} value={scopeId}
                      onChange={(e) => setScopeId(e.target.value)}>
                      <option value="">Select…</option>
                      {scopeType === "category"
                        ? CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)
                        : pickerProducts.map((p: { id?: string; slug?: string; name: string; weightGrams: number }) => <option key={p.slug ?? p.id} value={p.slug ?? p.id}>{p.name} {p.weightGrams} gm</option>)}
                    </select></Field>)}
              </div>
              <p className="text-xs text-charcoal/65">Validation (window, limits, scope) runs as pure logic in cart/checkout now; backend validation arrives with Supabase.</p>
              <div className="flex gap-3 items-center flex-wrap"><button className={btnPrimary} type="submit">Create coupon</button>
                {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}</div>
            </form>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function CouponsPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealCouponsPage /> : <DemoCouponsPage />;
}
