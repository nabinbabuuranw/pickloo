"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { Product } from "@/lib/products";
import { formatNpr } from "@/lib/money";
import { useStore } from "./store-provider";
import { LiquidHeart } from "./liquid-heart";
import { AddToCartButton } from "./add-to-cart-button";
import { useAddToCartAction } from "./use-add-to-cart-action";
import { storefrontStockLabel } from "@/lib/stock";
import { formatPreorderDate } from "@/lib/preorder";
import { useLiveStock } from "./live-refresh";
import { flyToCart } from "./motion/fly-to-cart";
import { MoneyValue } from "./motion/money-value";
import { DeliveryPromise } from "./delivery-promise";
import { motion, useReducedMotion } from "motion/react";
import { MOTION, motionTransition } from "@/lib/motion";

export function ProductDetailActions({ product }: { product: Product }) {
  const { addToCart, toggleWishlist, isWishlisted, cartDrawerOpen } = useStore();
  const router = useRouter();
  const reduced = useReducedMotion();
  const [quantity, setQuantity] = useState(1);
  const [stockMessage, setStockMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const wishlisted = isWishlisted(product.id);
  const stickyRef = useRef<HTMLDivElement>(null);
  const stickyButtonRef = useRef<HTMLDivElement>(null);
  const live = useLiveStock(product.slug, {
    stock: product.stock ?? null,
    lowStockThreshold: product.lowStockThreshold,
    allowPreorder: product.allowPreorder,
    preorderDispatchDate: product.preorderDispatchDate,
  });
  const stockLabel = storefrontStockLabel(live.stock, live.lowStockThreshold);
  const { state, outOfStock, isPreorder, purchase, maxQuantity, message, activate } =
    useAddToCartAction(product, quantity, live.stock, live);

  function onActivate() {
    const result = activate();
    if (result === "added") flyToCart(document.querySelector<HTMLElement>("[data-product-image]"));
    if (result === "checkout") router.push("/checkout");
  }

  function onStickyActivate() {
    const result = activate();
    if (result === "added") flyToCart(stickyButtonRef.current);
    if (result === "checkout") router.push("/checkout");
  }

  async function share() {
    const url = window.location.href;
    const data = { title: `${product.name} | PICKLOO`, text: product.description, url };
    try {
      if (navigator.share) {
        await navigator.share(data);
        setShareMessage("Shared.");
      } else {
        await navigator.clipboard.writeText(url);
        setShareMessage("Link copied to clipboard.");
      }
    } catch {
      setShareMessage("Sharing was cancelled.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center border border-charcoal/20 rounded-full bg-white" aria-label="Quantity">
          <button
            type="button"
            className="w-11 h-12 rounded-l-full hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
            aria-label="Decrease quantity"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
          >
            −
          </button>
          <span className="w-10 text-center font-semibold" aria-live="polite">{quantity}</span>
          <button
            type="button"
            className="w-11 h-12 rounded-r-full hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
            aria-label="Increase quantity"
            disabled={quantity >= maxQuantity}
            onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
          >
            +
          </button>
        </div>
        <AddToCartButton
          state={state}
          onActivate={onActivate}
          cappedLabel={`Only ${maxQuantity} left`}
          className="hidden min-w-[13rem] lg:inline-flex lg:flex-none"
          height="h-12"
        />
        <button
          type="button"
          disabled={outOfStock}
          onClick={() => {
            const r = addToCart(product.id, quantity, {
              openDrawer: false, preorder: isPreorder,
              preorderDispatchDate: purchase.dispatchDate, maxQuantity,
            });
            if (!r.ok) { setStockMessage(r.message ?? ""); return; }
            router.push("/checkout");
          }}
          className="press h-12 px-7 rounded-full bg-charcoal-deep disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal-deep"
        >
          {isPreorder ? "Pre-order Now" : "Buy Now"}
        </button>
      </div>
      <DeliveryPromise className="mt-3" />
      {isPreorder && (
        <p className="mt-3 text-sm font-bold text-secondary-dark">
          <span className="rounded-full bg-secondary-dark px-2.5 py-1 text-xs font-bold text-white">{purchase.badge}</span>{" "}
          Sold out for now — pre-order up to {maxQuantity} jars
          {formatPreorderDate(purchase.dispatchDate)
            ? `, dispatch by ${formatPreorderDate(purchase.dispatchDate)}`
            : ", dispatch date confirmed by phone"}.
          Cash on Delivery only, nothing to pay now.
        </p>
      )}
      {stockLabel && !outOfStock && !isPreorder && stockLabel !== "In stock" && (
        <motion.p key={stockLabel} initial={reduced ? false : { opacity: 0.5 }} animate={{ opacity: 1 }} transition={motionTransition(MOTION.crossfadeDurationS, reduced)} className="mt-3 text-sm font-bold text-warning">{stockLabel}{stockLabel.startsWith("Only") ? " — order soon." : " — limit 10 per order."}</motion.p>
      )}
      {(stockMessage || message) && <p role="alert" className="mt-2 text-sm font-semibold text-primary-dark">{stockMessage || message}</p>}
      <p aria-live="polite" className="sr-only">
        {state === "success" ? `${product.name} added to your cart.` : ""}
      </p>
      {state === "proceed" && (
        <p className="mt-2 text-sm">
          <Link href="/cart" className="font-semibold text-primary-dark underline underline-offset-2">View cart</Link>
          <span className="text-charcoal/50"> · </span>
          <Link href="/shop" className="font-semibold text-charcoal/70 underline underline-offset-2">Keep shopping</Link>
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-pressed={wishlisted}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-charcoal/25 bg-white px-5 py-2.5 text-sm font-semibold hover:border-primary-dark hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-primary-dark ${wishlisted ? "text-primary-dark" : ""}`}
        >
          <LiquidHeart filled={wishlisted} className="h-5 w-5" />
          {wishlisted ? "In Wishlist" : "Add to Wishlist"}
        </button>
        <button
          type="button"
          onClick={share}
          className="rounded-full border border-charcoal/25 bg-white px-5 py-2.5 text-sm font-semibold hover:border-charcoal-deep hover:text-charcoal-deep focus-visible:outline-2 focus-visible:outline-charcoal-deep"
        >
          Share Product
        </button>
        {shareMessage && (
          <span className="self-center text-sm text-charcoal/65 motion-fade-rise" role="status">{shareMessage}</span>
        )}
      </div>
      {/* Sticky mobile add-to-cart bar */}
      <div ref={stickyRef} className={`fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 lg:hidden ${cartDrawerOpen ? "hidden" : ""} bg-white shadow-dialog border-t border-line px-4 py-3 flex items-center gap-3`}>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{product.name} {product.weightGrams}g</p>
          <p className="text-sm font-extrabold text-primary-dark"><MoneyValue paisa={product.pricePaisa} rollKey="product-price-sticky" /></p>
        </div>
        <div ref={stickyButtonRef} className="ml-auto shrink-0">
          <AddToCartButton
            state={state}
            onActivate={onStickyActivate}
            cappedLabel={`Only ${maxQuantity} left`}
            compact
            className="px-5"
            height="h-11"
          />
        </div>
      </div>
    </div>
  );
}
