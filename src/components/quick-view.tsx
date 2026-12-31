"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isPackshot, type Product, productAlt } from "@/lib/products";
import { useStore } from "./store-provider";
import { LiquidHeart } from "./liquid-heart";
import { motion, useReducedMotion } from "motion/react";
import { DIST, MOTION, motionTransition } from "@/lib/motion";
import { ProtectedImage } from "./protected-image";
import { AddToCartButton } from "./add-to-cart-button";
import { useAddToCartAction } from "./use-add-to-cart-action";
import { storefrontStockLabel } from "@/lib/stock";
import { flyToCart } from "./motion/fly-to-cart";
import { MoneyValue } from "./motion/money-value";
import { MorphLink } from "./motion/morph-link";
import { MorphPhoto } from "./motion/morph-photo";

export function QuickView({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const { toggleWishlist, isWishlisted } = useStore();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const closeRef = useRef<HTMLButtonElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const { state, outOfStock, isPreorder, purchase, maxQuantity, message, activate } =
    useAddToCartAction(product, quantity, product.stock, {
      allowPreorder: product.allowPreorder,
      preorderDispatchDate: product.preorderDispatchDate,
      lowStockThreshold: product.lowStockThreshold,
    });
  const stockLabel = isPreorder
    ? purchase.badge
    : storefrontStockLabel(product.stock, product.lowStockThreshold);
  const wishlisted = isWishlisted(product.id);

  useEffect(() => {
    closeRef.current?.focus();
    // Scroll lock: the page behind the dialog must not move (touch or
    // wheel) while it is open. Restore whatever overflow was there before,
    // so a lock held by something else (cart drawer) is never cleared.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const panel = closeRef.current?.closest('[role="dialog"]');
        const f = panel?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!f?.length) return;
        const first=f[0], last=f[f.length-1];
        if (e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}
        else if (!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  // Portal to <body>: the card that opens this is a transformed
  // motion.article (hover lift / tap scale), and a transformed ancestor
  // becomes the containing block for fixed descendants — the dialog would
  // be sized/positioned to the card, not the viewport, and clipped by
  // ancestors. At body level inset-0 is the viewport again.
  return createPortal(
    <motion.div
      data-quick-view-backdrop
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-charcoal-deep/60 p-0 sm:p-6"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      initial={{ opacity: reduced ? 1 : 0 }}
      animate={{ opacity: 1 }}
      transition={motionTransition(MOTION.crossfadeDurationS, reduced)}
    >
      <motion.div
        initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : DIST.soft }}
        animate={{ opacity: 1, y: 0 }}
        transition={motionTransition(MOTION.crossfadeDurationS, reduced)}
        data-morph-root
        role="dialog"
        aria-modal="true"
        aria-label={`Quick view: ${product.name}`}
        className="bg-white w-full min-w-0 max-w-2xl max-h-[92vh] overflow-y-auto overflow-x-hidden rounded-t-3xl sm:rounded-3xl p-5 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary-dark">Quick View</p>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="w-11 h-11 rounded-full border border-charcoal/15 hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <div className="mt-3 grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div ref={imageRef} className={`relative min-w-0 ${isPackshot(product.image) ? "bg-white" : "bg-warm"} rounded-2xl overflow-hidden aspect-[4/3]`}><MorphPhoto slug={product.slug} className="absolute inset-0 block">
            {stockLabel && (<span className={`absolute top-3 right-3 z-10 text-xs font-bold rounded-full px-2.5 py-1 ${outOfStock ? "bg-charcoal text-white" : stockLabel === "In stock" ? "bg-secondary-soft text-secondary-dark border border-secondary-dark/30" : "bg-warning-soft text-warning border border-warning-border"}`}>{stockLabel}</span>)}
            <ProtectedImage src={product.image} alt={productAlt(product)} fill sizes="(max-width: 640px) 90vw, 320px" className={isPackshot(product.image) ? "object-contain" : "object-cover"} /></MorphPhoto>
          </div>

          <div className="min-w-0">
            <h2 className="text-xl font-extrabold text-charcoal">{product.name}</h2>
            <p className="text-sm text-charcoal/65">{product.weightGrams} gm · Chicken Pickle</p>
            <p className="mt-3">
<span className="text-2xl font-extrabold text-charcoal"><MoneyValue paisa={product.pricePaisa} /></span>
            </p>
            <p className="text-xs text-charcoal/50">
            </p>
            {isPreorder && (
              <p className="mt-2 text-sm font-bold text-secondary-dark">
                Sold out for now — pre-order up to {maxQuantity} jars. Cash on Delivery only.
              </p>
            )}
            {stockLabel && !outOfStock && !isPreorder && stockLabel !== "In stock" && (
              <p className="mt-2 text-sm font-bold text-warning">{stockLabel}</p>
            )}
            <p className="mt-3 text-sm text-charcoal/80">{product.description}</p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <div className="flex items-center border border-charcoal/20 rounded-full" aria-label="Quantity">
                <button
                  type="button"
                  className="w-11 h-11 rounded-l-full hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
                  aria-label={`Decrease quantity of ${product.name}`}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{quantity}</span>
                <button
                  type="button"
                  className="w-11 h-11 rounded-r-full hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
                  aria-label={`Increase quantity of ${product.name}`}
                  disabled={quantity >= maxQuantity}
                  onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                >
                  +
                </button>
              </div>
              <AddToCartButton
                state={state}
                onActivate={() => {
                  const result = activate();
                  if (result === "added") flyToCart(imageRef.current);
                  if (result === "checkout") { onClose(); router.push("/checkout"); }
                }}
                cappedLabel={`Only ${maxQuantity} left`}
                compact
                className="flex-1 min-w-0 text-sm"
                height="h-11"
              />
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-pressed={wishlisted}
                aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
                className={`w-11 h-11 rounded-full border border-charcoal/20 text-lg hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-primary-dark ${wishlisted ? "text-primary-dark" : ""}`}
              >
                <LiquidHeart filled={wishlisted} className="mx-auto h-5 w-5" />
              </button>
            </div>

            {message && <p role="alert" className="mt-2 text-sm font-semibold text-primary-dark">{message}</p>}
            <p aria-live="polite" className="sr-only">
              {state === "success" ? `${product.name} added to your cart.` : ""}
            </p>
            <MorphLink
              slug={product.slug}
              href={`/products/${product.slug}`}
              className="mt-3 flex h-11 items-center justify-center rounded-full border border-primary-dark text-primary-dark text-sm font-semibold hover:bg-primary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
            >
              View Full Details
            </MorphLink>
          </div>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
