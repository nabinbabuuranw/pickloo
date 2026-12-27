"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { formatNpr } from "@/lib/money";
import { PRODUCTS } from "@/lib/products";
import {
  NEPAL_PROVINCES,
  PAYMENT_METHODS,
  checkoutSchema,
  fieldErrors,
  normaliseNepalMobile,
  type CheckoutInput,
} from "@/lib/validation";
import { useStore } from "@/components/store-provider";
import { useDemo } from "@/components/demo-provider";
import { calculateOrderTotals, createDemoOrder, type DemoOrder } from "@/lib/demo-db";
import { useBackend } from "@/components/use-backend";
import type { RealOrder } from "@/lib/orders-shared";
import { EmptyState, Field, PageShell, PendingNotice, inputClass } from "@/components/ui";
import { DELIVERY_CONFIG, deliveryConfigured, servedDistricts } from "@/lib/delivery";

export default function CheckoutPage() {
  const { lines, subtotalPaisa, hydrated, couponCode, setCouponCode, clearCart } = useStore();
  const { db, update } = useDemo();
  const backend = useBackend();
  const real = backend.dbConfigured;
  const [couponInput, setCouponInput] = useState(couponCode);
  const [createdOrder, setCreatedOrder] = useState<DemoOrder | RealOrder | null>(null);
  const [placing, setPlacing] = useState(false);
  const idempotencyKey = useRef(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
  const [orderError, setOrderError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<CheckoutInput | null>(null);

  // Real backend: server prices DB coupons in the order transaction;
  // display totals must not use the demo seed coupon (DEMO10 leak).
  const coupon = real
    ? undefined
    : db.coupons.find((c) => c.code === couponCode.trim().toUpperCase() && couponCode.trim() !== "");
  const totals = calculateOrderTotals(lines.map((l) => ({ ...l, categoryId: PRODUCTS.find((p) => p.id === l.productId)?.category })), coupon, null, { customerId: db.profile.id, usages: db.couponUsages });
  function applyCoupon() { setCouponCode(couponInput.trim().toUpperCase()); }
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const data = {
      fullName: String(form.get("fullName") ?? ""),
      phone: String(form.get("phone") ?? ""),
      email: String(form.get("email") ?? ""),
      province: String(form.get("province") ?? ""),
      district: String(form.get("district") ?? ""),
      municipality: String(form.get("municipality") ?? ""),
      ward: String(form.get("ward") ?? ""),
      city: String(form.get("municipality") ?? ""),
      locality: String(form.get("locality") ?? ""),
      address: String(form.get("address") ?? ""),
      deliveryInstructions: String(form.get("deliveryInstructions") ?? ""),
      paymentMethod: String(form.get("paymentMethod") ?? ""),
    };
    const result = checkoutSchema.safeParse(data);
    if (!result.success) {
      setErrors(fieldErrors(result.error));
      setSubmitted(null);
      return;
    }
    setErrors({});
    setOrderError("");
    if (real) {
      // REAL order: server re-prices from the catalogue and stores in Postgres.
      setPlacing(true);
      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer: result.data,
            items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
            couponCode,
            idempotencyKey: idempotencyKey.current,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setOrderError(data.error ?? "Could not place the order. Please try again or call us.");
          return;
        }
        setCreatedOrder(data.order as RealOrder);
        setSubmitted(result.data);
        clearCart();
        setCouponCode(""); setCouponInput("");
      } catch {
        setOrderError("Network error — order was not placed. Please try again or call us.");
      } finally {
        setPlacing(false);
      }
      return;
    }
    // DEMO fallback (database not provisioned): clearly-labelled DEMO order
    // in the local demo DB. No real order, no payment.
    let created: DemoOrder | null = null;
    update((d) => {
      const result2 = createDemoOrder(d, result.data,
        lines.map((l) => ({ productId: l.productId, name: l.name, weightGrams: l.weightGrams,
          unitPricePaisa: l.unitPricePaisa, quantity: l.quantity })), couponCode);
      created = result2.order;
      return result2.db;
    });
    setCreatedOrder(created);
    setSubmitted(result.data);
    clearCart();
    setCouponCode(""); setCouponInput("");
  }

  if (hydrated && lines.length === 0 && !submitted) {
    return (
      <PageShell title="Checkout">
        <EmptyState
          title="Your cart is empty"
          message="Add a product before checking out."
          actionHref="/shop"
          actionLabel="Browse Products"
        />
      </PageShell>
    );
  }

  return (
    <PageShell title="Checkout" intro={real
      ? "Cash on Delivery — pay when your Pickloo jars arrive. Delivery charge is confirmed by phone."
      : "Demo checkout — creates a labelled DEMO order locally. Orders not live, database setup pending."}>
      {!real && (
      <div className="mb-6">
        <PendingNotice>
          <strong>Demo checkout.</strong> Submitting creates a <strong>DEMO order in this
          browser only</strong> (visible in customer/admin dashboards + track-order) — it does
          <strong> not</strong> place a real order or take payment. Real checkout arrives once
          the database is connected.
        </PendingNotice>
      </div>
      )}

      {submitted ? (
        <section className="bg-white rounded-[2rem] border border-line shadow-card p-8" aria-labelledby="demo-summary-heading">
          <h2 id="demo-summary-heading" className="text-2xl font-extrabold text-charcoal">
            {real ? "Order placed — dhanyabad!" : "Demo order created — orders not live"}
          </h2>
          <p className="mt-2 text-charcoal/70">
            {real ? (
              <>Your Cash on Delivery order is confirmed. We will call{" "}
              <strong>{normaliseNepalMobile(submitted.phone)}</strong> to confirm delivery
              details and the delivery charge. Track it any time with your order ID and phone number.</>
            ) : (
              <>A clearly-labelled <strong>demo order</strong> was saved in this browser only.
              No real order was placed and no payment was taken. It now appears in
              Account → Orders, Admin → Orders, and Track Order (demo ID below).</>
            )}
          </p>
          {createdOrder && (
            <p className="mt-4 text-lg">{real ? "Order ID" : "Demo order ID"}: <strong className="text-primary-dark">{createdOrder.id}</strong></p>
          )}
          <dl className="mt-6 grid gap-3 sm:grid-cols-2 text-sm">
            <div><dt className="text-charcoal/55">Name</dt><dd className="font-semibold">{submitted.fullName}</dd></div>
            <div><dt className="text-charcoal/55">Phone</dt><dd className="font-semibold">{normaliseNepalMobile(submitted.phone)}</dd></div>
            {submitted.email && (
              <div><dt className="text-charcoal/55">Email</dt><dd className="font-semibold">{submitted.email}</dd></div>
            )}
            <div>
              <dt className="text-charcoal/55">Delivery address</dt>
              <dd className="font-semibold">
                {submitted.address}, {submitted.locality}, {submitted.municipality}
                {submitted.ward ? ` Ward ${submitted.ward}` : ""}, {submitted.district}, {submitted.province}
              </dd>
            </div>
            <div>
              <dt className="text-charcoal/55">Payment method (selected)</dt>
              <dd className="font-semibold">
                {PAYMENT_METHODS.find((m) => m.id === submitted.paymentMethod)?.label}
              </dd>
            </div>
          </dl>
          <ul className="mt-6 divide-y divide-charcoal/10 border-y border-line text-sm">
            {(createdOrder?.items ?? lines).map((line) => (
              <li key={line.productId} className="py-3 flex justify-between">
                <span>{line.name} {line.weightGrams}g × {line.quantity}</span>
                <span className="font-semibold">{formatNpr(line.unitPricePaisa * line.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-semibold">{formatNpr(createdOrder?.subtotalPaisa ?? subtotalPaisa)}</dd></div>
            {(createdOrder?.discountPaisa ?? 0) > 0 && (
              <div className="flex justify-between"><dt>Coupon {createdOrder?.couponCode}</dt><dd>−{formatNpr(createdOrder?.discountPaisa ?? 0)}</dd></div>)}
            <div className="flex justify-between"><dt>Delivery charge</dt><dd>Confirmed by phone</dd></div>
            <div className="flex justify-between text-base font-bold">
              <dt>{real ? "Total (before delivery)" : "Total (before delivery, demo)"}</dt><dd className="text-primary-dark">{formatNpr(createdOrder?.totalPaisa ?? subtotalPaisa)}</dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => { setSubmitted(null); setCreatedOrder(null); }}
              className="rounded-full border border-charcoal/25 font-semibold px-6 py-2.5 text-sm hover:border-primary-dark hover:text-primary-dark"
            >
              {real ? "Place Another Order" : "New Demo Checkout"}
            </button>
            <Link href="/shop" className="rounded-full bg-primary-dark text-white font-semibold px-6 py-2.5 text-sm hover:bg-primary-darker">
              Continue Shopping
            </Link>
          </div>
        </section>
      ) : (
        <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 bg-white rounded-[2rem] border border-line shadow-card p-6 sm:p-8 space-y-5">
            <h2 className="text-lg font-extrabold text-charcoal">Delivery Details</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
                <input id="fullName" name="fullName" autoComplete="name" className={inputClass}
                  aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? "fullName-error" : undefined} />
              </Field>
              <Field label="Mobile number" htmlFor="phone" error={errors.phone} hint="Nepal mobile, e.g. 98XXXXXXXX">
                <input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" className={inputClass}
                  aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : undefined} />
              </Field>
              <Field label="Email (optional)" htmlFor="email" error={errors.email}>
                <input id="email" name="email" type="email" autoComplete="email" className={inputClass}
                  aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
              </Field>
              <Field label="Province" htmlFor="province" error={errors.province}>
                <select id="province" name="province" defaultValue="" className={inputClass}
                  aria-invalid={Boolean(errors.province)} aria-describedby={errors.province ? "province-error" : undefined}>
                  <option value="" disabled>Select province</option>
                  {NEPAL_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </Field>
              <Field label="District" htmlFor="district" error={errors.district}>
                {deliveryConfigured() ? (
                  <select id="district" name="district" defaultValue="" className={inputClass}
                    aria-invalid={Boolean(errors.district)} aria-describedby={errors.district ? "district-error" : undefined}>
                    <option value="" disabled>Select district</option>
                    {servedDistricts().map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                ) : (
                  <input id="district" name="district" autoComplete="address-level2" className={inputClass}
                    aria-invalid={Boolean(errors.district)} aria-describedby={errors.district ? "district-error" : undefined} />
                )}
              </Field>
              <Field label="Municipality" htmlFor="municipality" error={errors.municipality}>
                <input id="municipality" name="municipality" autoComplete="address-level2" className={inputClass}
                  placeholder="e.g. Inaruwa"
                  aria-invalid={Boolean(errors.municipality)} aria-describedby={errors.municipality ? "municipality-error" : undefined} />
              </Field>
              <Field label="Ward (optional)" htmlFor="ward" error={errors.ward}>
                <input id="ward" name="ward" inputMode="numeric" className={inputClass}
                  placeholder="e.g. 1"
                  aria-invalid={Boolean(errors.ward)} aria-describedby={errors.ward ? "ward-error" : undefined} />
              </Field>
              <Field label="Locality / Tole" htmlFor="locality" error={errors.locality}>
                <input id="locality" name="locality" className={inputClass}
                  aria-invalid={Boolean(errors.locality)} aria-describedby={errors.locality ? "locality-error" : undefined} />
              </Field>
            </div>
            <Field label="Full address" htmlFor="address" error={errors.address}>
              <input id="address" name="address" autoComplete="street-address" className={inputClass}
                aria-invalid={Boolean(errors.address)} aria-describedby={errors.address ? "address-error" : undefined} />
            </Field>
            <Field label="Delivery instructions (optional)" htmlFor="deliveryInstructions" error={errors.deliveryInstructions}>
              <textarea id="deliveryInstructions" name="deliveryInstructions" rows={3} className={inputClass} />
            </Field>

            <fieldset>
              <legend className="text-sm font-semibold text-charcoal mb-2">Payment method</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {PAYMENT_METHODS.map((method) => (
                  <label
                    key={method.id}
                    className={`flex items-center gap-2.5 rounded-xl border border-charcoal/20 px-4 py-3 text-sm font-medium has-checked:border-primary-dark has-checked:bg-primary-dark/5 ${method.available ? "cursor-pointer" : "opacity-55 cursor-not-allowed"}`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method.id}
                      disabled={!method.available}
                      defaultChecked={method.id === "cod"}
                      className="accent-primary-dark w-4 h-4"
                    />
                    {method.label}
                  </label>
                ))}
              </div>
              {errors.paymentMethod && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-primary-dark">{errors.paymentMethod}</p>
              )}
              <p className="mt-2 text-xs text-charcoal/55">
                Cash on Delivery is the current payment method. eSewa, Khalti and Fonepay are
                coming soon — merchant setup and sandbox verification are still pending, so
                they can&apos;t be selected yet.{real ? " Pay in cash when your order arrives." : " No payment is taken in this demo."}
              </p>
            </fieldset>
          </div>

          <aside className="bg-white rounded-[2rem] border border-line shadow-card p-6 h-fit" aria-label="Order summary">
            <h2 className="text-lg font-extrabold text-charcoal">Order Summary</h2>
            <ul className="mt-4 divide-y divide-charcoal/10 text-sm">
              {lines.map((line) => (
                <li key={line.productId} className="py-3 flex justify-between gap-3">
                  <span>{line.name} {line.weightGrams}g × {line.quantity}</span>
                  <span className="font-semibold shrink-0">{formatNpr(line.lineTotalPaisa)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-charcoal/65">Subtotal</dt><dd className="font-semibold">{formatNpr(subtotalPaisa)}</dd></div>
              <div className="flex justify-between"><dt className="text-charcoal/65">Delivery charge</dt><dd>{deliveryConfigured() ? "By district — confirmed by phone" : "Confirmed by phone"}</dd></div>
              {deliveryConfigured() && (
                <p className="text-xs text-charcoal/55">We deliver to: {DELIVERY_CONFIG.zones.map((z) => `${z.district} (${formatNpr(z.feePaisa)})`).join(", ")}.</p>
              )}
              {totals.discountPaisa > 0 && (
                <div className="flex justify-between text-primary-dark">
                  <dt>Coupon {coupon?.code}</dt><dd className="font-semibold">−{formatNpr(totals.discountPaisa)}</dd>
                </div>
              )}
              <div className="border-t border-line pt-3 flex justify-between font-bold">
                <dt>Total (before delivery)</dt><dd className="text-primary-dark">{formatNpr(totals.totalPaisa)}</dd>
              </div>
            </dl>
            <div className="mt-4">
              <label htmlFor="coupon" className="block text-sm font-semibold mb-1.5">{real ? "Coupon code" : "Demo coupon code"}</label>
              <div className="flex gap-2">
                <input id="coupon" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Coupon code" className="w-full rounded-xl border border-charcoal/20 px-3 py-2 text-sm uppercase focus:outline-2 focus:outline-primary-dark" />
                <button type="button" onClick={applyCoupon}
                  className="rounded-full border border-charcoal/25 font-semibold px-4 text-sm hover:border-primary-dark hover:text-primary-dark">Apply</button>
              </div>
              {couponCode && (real
                ? <p role="status" className="text-xs text-primary-dark mt-1.5">Coupon {couponCode} will be validated when you place the order.</p>
                : totals.couponError
                ? <p role="alert" className="text-xs text-primary-dark mt-1.5">{totals.couponError}</p>
                : <p role="status" className="text-xs text-primary-dark mt-1.5">Coupon {coupon?.code} applied (demo).</p>)}
            </div>
            {orderError && (
              <p role="alert" className="mt-4 text-sm font-medium text-primary-dark">{orderError}</p>
            )}
            <button
              type="submit"
              disabled={placing}
              className="mt-5 w-full rounded-full bg-primary-dark text-white font-semibold py-3 hover:bg-primary-darker disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
            >
              {placing ? "Placing order…" : real ? "Place Order (Cash on Delivery)" : "Create Demo Order"}
            </button>
            <p className="mt-3 text-xs text-center text-charcoal/55">
              {real
                ? "Delivery charge confirmed by phone. No online payment needed."
                : "Demo only — saves a DEMO order locally, no real order/payment."}
            </p>
          </aside>
        </form>
      )}
    </PageShell>
  );
}
