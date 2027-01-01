"use client";

import { FadeImage } from "@/components/motion/fade-image";
import Link from "next/link";
import { formatNpr } from "@/lib/money";
import { PRODUCTS } from "@/lib/products";
import { getProductById } from "@/lib/products";
import { useEffect, useState } from "react";
import { QuantityValue } from "@/components/motion/page-enter";
import { MoneyValue } from "@/components/motion/money-value";
import { useStore } from "@/components/store-provider";
import { useDemo } from "@/components/demo-provider";
import { useBackend } from "@/components/use-backend";
import { calculateOrderTotals } from "@/lib/demo-db";
import { EmptyState, PageShell, PendingNotice } from "@/components/ui";
import { CartIcon } from "@/components/cart-icon";
import { maxQuantityForStock, storefrontStockLabel } from "@/lib/stock";
import { cartPreorderSummary, formatPreorderDate, PREORDER_MAX_QUANTITY } from "@/lib/preorder";
import { ScrollReveal } from "@/components/scroll-reveal";
import { SkeletonCart } from "@/components/skeleton";
import { useDelayedFlag } from "@/components/delayed-skeleton";
import { DeliveryPromise } from "@/components/delivery-promise";
import { useCouponValidation } from "@/components/use-coupon-validation";
import { LoadingLoop } from "@/components/loading-loop";
import { checkoutMode } from "@/lib/backend-state";
import type { CartLine } from "@/lib/cart-logic";

export default function CartPage() {
  const { lines, unavailableLines, subtotalPaisa, updateQuantity, removeFromCart, clearCart, hydrated,
    couponCode, setCouponCode, stockById, lowStockThresholdById, cartReadError } = useStore();
  const { db } = useDemo();
  const backend = useBackend();
  const [couponInput, setCouponInput] = useState(couponCode);
  // Same shared store as checkout: applying/removing here is what checkout
  // sees, and vice versa. Real backend validates via
  // POST /api/coupons/validate (server priceOrder) — never priced from
  // the demo seed here (DEMO10 leak); demo prices the seed coupon locally.
  const demo = checkoutMode({
    status: backend.status,
    isProduction: process.env.NODE_ENV === "production",
  }) === "demo";
  const couponValidation = useCouponValidation({
    enabled: !demo, couponCode, setCouponCode, lines,
  });
  useEffect(() => { setCouponInput(couponCode); }, [couponCode]);
  const coupon = !demo
    ? undefined
    : db.coupons.find((c) => c.code === couponCode.trim().toUpperCase() && couponCode.trim() !== "");
  const showCartSkeleton = useDelayedFlag(!hydrated, 150, 300);
  const totals = calculateOrderTotals(lines.map((l) => ({ ...l, categoryId: l.category ?? PRODUCTS.find((p) => p.id === l.productId)?.category })), coupon, null, { customerId: db.profile.id, usages: db.couponUsages });
  const discountPaisa = demo ? totals.discountPaisa : couponValidation.discountPaisa;
  const totalPaisa = Math.max(0, subtotalPaisa - discountPaisa);
  function removeCoupon() {
    couponValidation.removeCoupon();
    setCouponInput("");
  }

  return (
    <PageShell title="Your Cart" intro="Your jars are saved on this device.">
      {showCartSkeleton ? (
        <SkeletonCart />
      ) : !hydrated ? null : cartReadError && lines.length === 0 ? (
        <div className="rounded-[1.75rem] border border-warning-border bg-warning-soft p-8 text-warning" role="alert">
          <p className="font-bold">We could not read your saved cart.</p>
          <p className="mt-1 text-sm">Your saved jars were not changed. Reload the page to try again, or browse the shop to start a new cart.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={() => window.location.reload()} className="min-h-11 rounded-full bg-primary-dark px-5 text-sm font-semibold text-white">Reload cart</button>
            <Link href="/shop" className="inline-flex min-h-11 items-center rounded-full border border-warning px-5 text-sm font-semibold">Browse Products</Link>
          </div>
        </div>
      ) : lines.length === 0 && unavailableLines.length > 0 ? (
        <div className="space-y-4">
          <UnavailableLines lines={unavailableLines} onRemove={removeFromCart} />
          <EmptyState icon={<CartIcon className="mx-auto mb-5 h-14 w-14 text-charcoal/50" />} title="No available jars" message="The jars above are no longer available. Browse the shop for current jars." actionHref="/shop" actionLabel="Browse Products" />
        </div>
      ) : lines.length === 0 ? (
        <div className="motion-fade-rise"><EmptyState
          icon={<CartIcon className="mx-auto mb-5 h-14 w-14 text-charcoal/50" />}
          title="Your cart is empty"
          message="Add a jar of Pickloo chicken pickle to get started."
          actionHref="/shop"
          actionLabel="Browse Products"
        /></div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            {unavailableLines.length > 0 && <UnavailableLines lines={unavailableLines} onRemove={removeFromCart} />}
            {lines.map((line) => {
              const product = getProductById(line.productId);
              return (
                <article
                  key={line.productId}
                  className="bg-white rounded-[1.75rem] border border-line shadow-card p-5 flex gap-5 items-center"
                >
                  <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-2xl bg-white">
                    {product && <FadeImage src={product.image} alt={product.imageAlt} fill sizes="112px" className="object-contain" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="font-bold text-charcoal">
                      {product ? (
                        <Link href={`/products/${product.slug}`} className="hover:text-primary-dark">
                          {line.name}
                        </Link>
                      ) : (
                        line.name
                      )}
                    </h2>
                    <p className="text-sm text-charcoal/65">{line.weightGrams} gm · {formatNpr(line.unitPricePaisa)} per jar
                      {line.isPreorder && (
                        <span className="ml-2 rounded-full bg-secondary-dark px-2 py-0.5 text-[11px] font-bold text-white">Pre-order</span>
                      )}
                    </p>
                    {line.isPreorder && (
                      <p className="mt-1 text-xs font-semibold text-secondary-dark">
                        {formatPreorderDate(line.preorderDispatchDate)
                          ? `Dispatch by ${formatPreorderDate(line.preorderDispatchDate)} · `
                          : ""}Cash on Delivery only — nothing to pay now.
                      </p>
                    )}
                    {!line.isPreorder && (() => { const l = storefrontStockLabel(stockById[line.productId], lowStockThresholdById[line.productId]); return (l && l !== "In stock") || line.quantity > maxQuantityForStock(stockById[line.productId]); })() && (
                      <p className="mt-1 text-xs font-bold text-primary-dark">
                        {storefrontStockLabel(stockById[line.productId],
                          lowStockThresholdById[line.productId])}
                        {line.quantity > maxQuantityForStock(stockById[line.productId])
                          ? ` — over limit (max ${maxQuantityForStock(stockById[line.productId])} jars), reduce quantity to check out. Nothing was changed for you.` : ""}
                      </p>
                    )}
                    {line.isPreorder && line.quantity > PREORDER_MAX_QUANTITY && (
                      <p role="alert" className="mt-1 text-xs font-bold text-primary-dark">
                        Over the pre-order limit (max {PREORDER_MAX_QUANTITY} jars) — reduce quantity to check out. Nothing was changed for you.
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <div className="flex items-center border border-charcoal/20 rounded-full" aria-label={`Quantity for ${line.name}`}>
                        <button
                          type="button"
                          className="w-11 h-11 rounded-l-full hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
                          aria-label={`Decrease quantity of ${line.name}`}
                          onClick={() => updateQuantity(line.productId, line.quantity - 1)}
                        >
                          −
                        </button>
                        <QuantityValue value={line.quantity} className="w-8 text-center text-sm font-semibold" />
                        <button
                          type="button"
                          className="w-11 h-11 rounded-r-full hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
                          aria-label={`Increase quantity of ${line.name}`}
                          disabled={line.quantity >= (line.isPreorder ? PREORDER_MAX_QUANTITY : maxQuantityForStock(stockById[line.productId]))}
                          onClick={() => updateQuantity(line.productId, line.quantity + 1)}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(line.productId)}
                        className="text-sm font-medium text-primary-dark hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <p className="font-extrabold text-charcoal shrink-0"><MoneyValue paisa={line.lineTotalPaisa} /></p>
                </article>
              );
            })}
            <button type="button" onClick={clearCart} className="text-sm font-medium text-charcoal/65 hover:text-primary-dark hover:underline">
              Clear cart
            </button>
          </div>

          <ScrollReveal><aside className="bg-white rounded-[1.75rem] border border-line shadow-card p-6 h-fit" aria-label="Order summary">
            <h2 className="text-lg font-extrabold text-charcoal">Order Summary</h2>
            {cartPreorderSummary(lines).copy && (
              <p role="status" className="mt-4 rounded-xl bg-secondary-soft p-3 text-xs font-semibold text-secondary-dark">
                {cartPreorderSummary(lines).copy}
              </p>
            )}
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-charcoal/65">Subtotal</dt>
                <dd className="font-semibold"><MoneyValue paisa={subtotalPaisa} /></dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-charcoal/65">Delivery charge</dt>
                <dd className="font-medium">Calculated at checkout</dd>
              </div>
              {discountPaisa > 0 && (
                <div className="flex justify-between text-primary-dark">
                  <dt>Coupon {demo ? coupon?.code : couponCode}</dt>
                  <dd className="font-semibold">−{formatNpr(discountPaisa)}</dd>
                </div>
              )}
              <div className="border-t border-line pt-3 flex justify-between text-base">
                <dt className="font-bold">Total (before delivery)</dt>
                <dd className="font-extrabold text-primary-dark"><MoneyValue paisa={totalPaisa} /></dd>
              </div>
            </dl>
            <DeliveryPromise className="mt-4" />
            <div className="mt-4">
              <label htmlFor="cart-coupon" className="block text-sm font-semibold mb-1.5">Coupon code</label>
              <div className="flex gap-2">
                <input id="cart-coupon" value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="Coupon code"
                  className="w-full rounded-xl border border-charcoal/20 px-3 py-2 text-sm uppercase focus:outline-2 focus:outline-primary-dark" />
                <button type="button" onClick={() => couponValidation.applyCoupon(couponInput)}
                  disabled={couponValidation.validation.status === "checking" || !couponInput.trim()}
                  className="rounded-full border border-charcoal/25 font-semibold px-4 text-sm hover:border-primary-dark hover:text-primary-dark disabled:opacity-60">
                  {couponValidation.validation.status === "checking" ? <span className="inline-flex items-center gap-1.5"><LoadingLoop size={16} label="Checking coupon" />Checking…</span> : "Apply"}
                </button>
              </div>
              {!demo && couponValidation.validation.status === "checking" && (
                <p role="status" className="text-xs text-charcoal/65 mt-1.5">
                  Checking coupon {couponValidation.validation.code}…
                </p>
              )}
              {!demo && couponValidation.validation.status === "invalid" && (
                <p role="alert" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-primary-dark">
                  {couponValidation.validation.error}
                  {couponCode && (
                    <button type="button" onClick={removeCoupon}
                      className="rounded-full border border-primary-dark/30 px-2 py-0.5 font-semibold hover:border-primary-dark">
                      Remove {couponCode}
                    </button>
                  )}
                </p>
              )}
              {!demo && couponCode && couponValidation.validation.status === "valid" && (
                <p role="status" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-primary-dark">
                  Coupon {couponCode} applied — you save {formatNpr(discountPaisa)}, carried to checkout.
                  <button type="button" onClick={removeCoupon}
                    className="rounded-full border border-primary-dark/30 px-2 py-0.5 font-semibold hover:border-primary-dark">
                    Remove
                  </button>
                </p>
              )}
              {!demo && couponCode && couponValidation.validation.status === "idle" && (
                <p role="status" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-primary-dark">
                  Coupon {couponCode} carried to checkout.
                  <button type="button" onClick={removeCoupon}
                    className="rounded-full border border-primary-dark/30 px-2 py-0.5 font-semibold hover:border-primary-dark">
                    Remove
                  </button>
                </p>
              )}
              {demo && couponCode && (
                totals.couponError
                ? (
                  <p role="alert" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-primary-dark">
                    {totals.couponError}
                    <button type="button" onClick={removeCoupon}
                      className="rounded-full border border-primary-dark/30 px-2 py-0.5 font-semibold hover:border-primary-dark">
                      Remove {couponCode}
                    </button>
                  </p>
                )
                : (
                  <p role="status" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-primary-dark">
                    Coupon {coupon?.code} applied — you save {formatNpr(discountPaisa)}, carried to checkout.
                    <button type="button" onClick={removeCoupon}
                      className="rounded-full border border-primary-dark/30 px-2 py-0.5 font-semibold hover:border-primary-dark">
                      Remove
                    </button>
                  </p>
                )
              )}
            </div>
            <Link
              href="/checkout"
              className="mt-5 block text-center rounded-full bg-primary-dark text-white font-semibold py-3 hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
            >
              Proceed to Checkout
            </Link>
            <Link href="/shop" className="mt-3 block text-center text-sm font-medium text-charcoal/70 hover:text-primary-dark">
              Continue shopping
            </Link>
            <div className="mt-5">
              <PendingNotice>
                Delivery is calculated from your district and area at checkout.
              </PendingNotice>
            </div>
          </aside></ScrollReveal>
        </div>
      )}
    </PageShell>
  );
}

function UnavailableLines({ lines, onRemove }: { lines: CartLine[]; onRemove: (id: string) => void }) {
  return (
    <div className="rounded-[1.75rem] border border-warning-border bg-warning-soft p-5 text-warning" role="alert">
      <p className="font-bold">Some jars are no longer available</p>
      <p className="mt-1 text-sm">They are not included in your total and will not be ordered.</p>
      <ul className="mt-3 space-y-2">
        {lines.map((line) => (
          <li key={line.productId} className="flex items-center justify-between gap-3 text-sm">
            <span>{line.name} {line.weightGrams ? `${line.weightGrams} gm` : ""} × {line.quantity}</span>
            <button type="button" onClick={() => onRemove(line.productId)} className="min-h-11 shrink-0 rounded-full border border-warning px-4 font-semibold">Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
