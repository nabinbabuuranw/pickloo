"use client";

import { FadeImage } from "@/components/motion/fade-image";
import Link from "next/link";
import { formatNpr } from "@/lib/money";
import { PRODUCTS } from "@/lib/products";
import { getProductById } from "@/lib/products";
import { useState } from "react";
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

export default function CartPage() {
  const { lines, subtotalPaisa, updateQuantity, removeFromCart, clearCart, hydrated,
    couponCode, setCouponCode, stockById, lowStockThresholdById, cartReadError } = useStore();
  const { db } = useDemo();
  const backend = useBackend();
  const [couponInput, setCouponInput] = useState(couponCode);
  // Real backend: coupons are DB/admin-managed and validated server-side
  // at checkout — never priced from the demo seed here (DEMO10 leak).
  const coupon = backend.dbConfigured
    ? undefined
    : db.coupons.find((c) => c.code === couponCode.trim().toUpperCase() && couponCode.trim() !== "");
  const showCartSkeleton = useDelayedFlag(!hydrated, 150, 300);
  const totals = calculateOrderTotals(lines.map((l) => ({ ...l, categoryId: PRODUCTS.find((p) => p.id === l.productId)?.category })), coupon, null, { customerId: db.profile.id, usages: db.couponUsages });

  return (
    <PageShell title="Your Cart" intro="Cart is saved on this device.">
      {showCartSkeleton ? (
        <SkeletonCart />
      ) : !hydrated ? null : cartReadError && lines.length === 0 ? (
        <div className="rounded-[1.75rem] border border-warning-border bg-warning-soft p-8 text-warning" role="alert">
          <p className="font-bold">We could not read your saved cart.</p>
          <p className="mt-1 text-sm">Your saved items were not changed. Reload the page to try again, or browse the shop to start a new cart.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={() => window.location.reload()} className="min-h-11 rounded-full bg-primary-dark px-5 text-sm font-semibold text-white">Reload cart</button>
            <Link href="/shop" className="inline-flex min-h-11 items-center rounded-full border border-warning px-5 text-sm font-semibold">Browse Products</Link>
          </div>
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
        <div className="shelf-cart grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-3">
            {lines.map((line) => {
              const product = getProductById(line.productId);
              return (
                <article
                  key={line.productId}
                  className="shelf-line bg-white rounded-[1.75rem] border border-line shadow-card p-4 flex gap-4 items-center"
                >
                  <div className="shelf-media relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-2xl bg-white sm:w-28">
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
                    <p className="text-sm text-charcoal/75">{line.weightGrams}g · {formatNpr(line.unitPricePaisa)} each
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
                          ? ` — over limit (max ${maxQuantityForStock(stockById[line.productId])}), reduce quantity to check out. Nothing was changed for you.` : ""}
                      </p>
                    )}
                    {line.isPreorder && line.quantity > PREORDER_MAX_QUANTITY && (
                      <p role="alert" className="mt-1 text-xs font-bold text-primary-dark">
                        Over the pre-order limit (max {PREORDER_MAX_QUANTITY}) — reduce quantity to check out. Nothing was changed for you.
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
                        className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-primary-dark hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <p className="font-extrabold text-charcoal shrink-0"><MoneyValue paisa={line.lineTotalPaisa} /></p>
                </article>
              );
            })}
            <button type="button" onClick={clearCart} className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-charcoal/75 hover:text-primary-dark hover:underline">
              Clear cart
            </button>
          </div>

          <ScrollReveal><aside className="shelf-panel bg-white rounded-[1.75rem] border border-line shadow-card p-5 h-fit" aria-label="Order summary">
            <h2 className="text-lg font-extrabold text-charcoal">Order Summary</h2>
            {cartPreorderSummary(lines).copy && (
              <p role="status" className="mt-4 rounded-xl bg-secondary-soft p-3 text-xs font-semibold text-secondary-dark">
                {cartPreorderSummary(lines).copy}
              </p>
            )}
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-charcoal/75">Subtotal</dt>
                <dd className="font-semibold"><MoneyValue paisa={subtotalPaisa} /></dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-charcoal/75">Delivery charge</dt>
                <dd className="font-medium">Calculated at checkout</dd>
              </div>
              {totals.discountPaisa > 0 && (
                <div className="flex justify-between text-primary-dark">
                  <dt>Coupon {coupon?.code}</dt>
                  <dd className="font-semibold">−{formatNpr(totals.discountPaisa)}</dd>
                </div>
              )}
              <div className="border-t border-line pt-3 flex justify-between text-base">
                <dt className="font-bold">Total (before delivery)</dt>
                <dd className="font-extrabold text-primary-dark"><MoneyValue paisa={totals.totalPaisa} /></dd>
              </div>
            </dl>
            <DeliveryPromise className="mt-4" />
            <div className="mt-4">
              <label htmlFor="cart-coupon" className="block text-sm font-semibold mb-1.5">Coupon code</label>
              <div className="flex gap-2">
                <input id="cart-coupon" value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="Coupon code"
                  className="min-h-11 w-full rounded-xl border border-charcoal/20 px-3 py-2 text-sm uppercase focus:outline-2 focus:outline-primary-dark" />
                <button type="button" onClick={() => setCouponCode(couponInput.trim().toUpperCase())}
                  className="min-h-11 shrink-0 rounded-full border border-charcoal/25 font-semibold px-4 text-sm hover:border-primary-dark hover:text-primary-dark">Apply</button>
              </div>
              {couponCode && (backend.dbConfigured
                ? <p role="status" className="text-xs text-primary-dark mt-1.5">Coupon {couponCode} carried to checkout — validated when you place the order.</p>
                : totals.couponError
                ? <p role="alert" className="text-xs text-primary-dark mt-1.5">{totals.couponError}</p>
                : <p role="status" className="text-xs text-primary-dark mt-1.5">Coupon {coupon?.code} applied, carried to checkout.</p>)}
            </div>
            <Link
              href="/checkout"
              className="mt-5 block text-center rounded-full bg-primary-dark text-white font-semibold py-3 hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
            >
              Proceed to Checkout
            </Link>
            <Link href="/shop" className="mt-2 flex min-h-11 items-center justify-center text-center text-sm font-medium text-charcoal/75 hover:text-primary-dark">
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
