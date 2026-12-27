"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { isPackshot, type Product, productAlt } from "@/lib/products";
import { formatNpr } from "@/lib/money";
import { useStore } from "./store-provider";
import { motion, useReducedMotion } from "motion/react";
import { MOTION, motionTransition } from "@/lib/motion";
import { FadeImage } from "./motion/fade-image";
import { AddToCartLabel } from "./motion/add-to-cart-label";
import { maxQuantityForStock, storefrontStockLabel } from "@/lib/stock";

export function QuickView({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [stockMessage, setStockMessage] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);
  const outOfStock = product.stock != null && product.stock <= 0;
  const stockLabel = storefrontStockLabel(product.stock, product.lowStockThreshold);
  const maxQuantity = maxQuantityForStock(product.stock);
  const wishlisted = isWishlisted(product.id);

  useEffect(() => {
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-charcoal-deep/60 p-0 sm:p-6"
      onClick={onClose}
      initial={{ opacity: reduced ? 1 : 0 }}
      animate={{ opacity: 1 }}
      transition={motionTransition(MOTION.crossfadeDurationS, reduced)}
    >
      <motion.div
        initial={{ opacity: reduced ? 1 : 0 }}
        animate={{ opacity: 1 }}
        transition={motionTransition(MOTION.crossfadeDurationS, reduced)}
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
            className="w-9 h-9 rounded-full border border-charcoal/15 hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <div className="mt-3 grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className={`relative min-w-0 ${isPackshot(product.image) ? "bg-white" : "bg-warm"} rounded-2xl overflow-hidden aspect-[4/3]`}>
            {stockLabel && (<span className={`absolute top-3 right-3 z-10 text-xs font-bold rounded-full px-2.5 py-1 ${outOfStock ? "bg-charcoal text-white" : stockLabel === "In stock" ? "bg-secondary-soft text-secondary-dark border border-secondary-dark/30" : "bg-warning-soft text-warning border border-warning-border"}`}>{stockLabel}</span>)}
            <FadeImage src={product.image} alt={productAlt(product)} fill sizes="(max-width: 640px) 90vw, 320px" className={isPackshot(product.image) ? "object-contain" : "object-cover"} />
          </div>

          <div className="min-w-0">
            <h2 className="text-xl font-extrabold text-charcoal">{product.name}</h2>
            <p className="text-sm text-charcoal/60">{product.weightGrams}g · Chicken Pickle</p>
            <p className="mt-3">
<span className="text-2xl font-extrabold text-charcoal">{formatNpr(product.pricePaisa)}</span>
            </p>
            <p className="text-xs text-charcoal/50">
            </p>
            {stockLabel && !outOfStock && stockLabel !== "In stock" && (
              <p className="mt-2 text-sm font-bold text-warning">{stockLabel}</p>
            )}
            <p className="mt-3 text-sm text-charcoal/80">{product.description}</p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <div className="flex items-center border border-charcoal/20 rounded-full" aria-label="Quantity">
                <button
                  type="button"
                  className="w-9 h-11 rounded-l-full hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
                  aria-label={`Decrease quantity of ${product.name}`}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{quantity}</span>
                <button
                  type="button"
                  className="w-9 h-11 rounded-r-full hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
                  aria-label={`Increase quantity of ${product.name}`}
                  disabled={quantity >= maxQuantity}
                  onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                >
                  +
                </button>
              </div>
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  const result = addToCart(product.id, quantity);
                  setStockMessage(result.message ?? "");
                  if (result.ok) {
                    setAdded(true);
                    window.setTimeout(() => setAdded(false), 1800);
                  }
                }}
                className="flex-1 h-11 rounded-full bg-charcoal disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark min-w-0"
              >
                <AddToCartLabel added={added} outOfStock={outOfStock} />
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-pressed={wishlisted}
                aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
                className="w-11 h-11 rounded-full border border-charcoal/20 text-lg hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-primary-dark"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto h-5 w-5" fill={wishlisted ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 20.5C7 16.5 3.5 13.2 3.5 9.3A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 3.3c0 3.9-3.5 7.2-8.5 11.2Z" /></svg>
              </button>
            </div>

            {stockMessage && <p role="alert" className="mt-2 text-sm font-semibold text-primary-dark">{stockMessage}</p>}
            <Link
              href={`/products/${product.slug}`}
              onClick={onClose}
              className="mt-3 flex h-11 items-center justify-center rounded-full border border-primary-dark text-primary-dark text-sm font-semibold hover:bg-primary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
            >
              View Full Details
            </Link>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
