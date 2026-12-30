"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ViewTransition, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { MOTION, motionTransition, productViewTransitionName } from "@/lib/motion";
import { ProtectedImage } from "./protected-image";
import { AddToCartLabel } from "./motion/add-to-cart-label";
import { isPackshot, type Product, productAlt } from "@/lib/products";
import { formatNpr } from "@/lib/money";
import { QuickView } from "./quick-view";
import { useStore } from "./store-provider";
import { storefrontStockLabel } from "@/lib/stock";
import { purchaseState } from "@/lib/preorder";
import { useLiveStock } from "./live-refresh";
import { useCanHover } from "./use-can-hover";
import { flyToCart } from "./motion/fly-to-cart";

export function ProductCard({
  product,
  layout = "grid",
  sharedImageTransition = false,
  eagerImage = false,
}: {
  product: Product;
  layout?: "grid" | "list";
  /** Opt-in only where each product renders once per page (duplicate
   *  view-transition names make the browser skip the transition). */
  sharedImageTransition?: boolean;
  /** First card in a grid: LCP element, do not lazy-load it. */
  eagerImage?: boolean;
}) {
  const reduced = useReducedMotion();
  const canHover = useCanHover();
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [stockMessage, setStockMessage] = useState("");
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const imageRef = useRef<HTMLDivElement>(null);
  const live = useLiveStock(product.slug, {
    stock: product.stock ?? null,
    lowStockThreshold: product.lowStockThreshold,
    allowPreorder: product.allowPreorder,
    preorderDispatchDate: product.preorderDispatchDate,
  });
  const purchase = purchaseState({
    stock: live.stock,
    lowStockThreshold: live.lowStockThreshold,
    allowPreorder: live.allowPreorder ?? product.allowPreorder,
    preorderDispatchDate: live.preorderDispatchDate ?? product.preorderDispatchDate,
  });
  const outOfStock = purchase.kind === "out";
  const isPreorder = purchase.isPreorder;
  const stockLabel = isPreorder
    ? purchase.badge
    : storefrontStockLabel(live.stock, live.lowStockThreshold);
  const maxQuantity = purchase.maxQuantity;
  const wishlisted = isWishlisted(product.id);

  function handleAdd() {
    const result = addToCart(product.id, quantity, {
      preorder: isPreorder,
      preorderDispatchDate: purchase.dispatchDate,
      maxQuantity,
    });
    setStockMessage(result.message ?? "");
    if (result.ok) {
      flyToCart(imageRef.current);
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1800);
    }
  }

  return (
    <motion.article
      whileHover={canHover && !reduced ? { y: -MOTION.cardHoverLiftPx } : undefined}
      whileTap={reduced ? undefined : { scale: MOTION.cardTapScale }}
      transition={motionTransition(0.2, reduced)}
      className={`cine-card group bg-white rounded-[1.75rem] border border-line shadow-card hover:border-primary-dark/40 hover:shadow-dialog transition-[border-color,box-shadow] duration-300 p-4 flex ${layout === "list" ? "flex-row gap-4" : "flex-col"}`}
    >
      <div ref={imageRef} className={`relative ${isPackshot(product.image) ? "bg-white" : "bg-warm-deep"} rounded-2xl overflow-hidden ${layout === "list" ? "w-40 sm:w-56 shrink-0 self-start aspect-[4/3]" : "aspect-[4/3]"}`}>
        <span className="absolute top-3 right-3 z-10 grid h-11 w-11 rotate-[-8deg] place-items-center rounded-full bg-charcoal text-center text-[11px] font-extrabold leading-tight text-white ring-2 ring-secondary">{product.weightGrams}<span className="-mt-1">g</span></span>
        {stockLabel && (
          <motion.span key={stockLabel} initial={reduced ? false : { opacity: 0.5 }} animate={{ opacity: 1 }} transition={motionTransition(MOTION.crossfadeDurationS, reduced)} className={`absolute bottom-3 left-3 z-10 text-xs font-bold rounded-full px-2.5 py-1 ${outOfStock ? "bg-charcoal text-white" : isPreorder ? "bg-secondary-dark text-white" : stockLabel === "In stock" ? "bg-secondary-soft text-secondary-dark border border-secondary-dark/30" : "bg-warning-soft text-warning border border-warning-border"}`}>{stockLabel}</motion.span>
        )}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-pressed={wishlisted}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          className="absolute top-3 left-3 z-10 w-11 h-11 rounded-full bg-white border border-charcoal/15 text-lg leading-none hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-primary-dark"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto h-5 w-5" fill={wishlisted ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 20.5C7 16.5 3.5 13.2 3.5 9.3A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 3.3c0 3.9-3.5 7.2-8.5 11.2Z" /></svg>
        </button>
        <Link href={`/products/${product.slug}`} aria-label={`View ${product.name}`} className="absolute inset-0">
          {sharedImageTransition ? (
            <ViewTransition name={productViewTransitionName(product.slug)}>
              <span className="absolute inset-0 block">
                <ProtectedImage
                  src={product.image}
                  alt={productAlt(product)}
                  fill
                  priority={eagerImage}
                  sizes="(max-width: 640px) 85vw, (max-width: 1024px) 50vw, 33vw"
                  className={`${isPackshot(product.image) ? "object-contain" : "object-cover"} card-image-zoom`}
                />
              </span>
            </ViewTransition>
          ) : (
            <ProtectedImage
              src={product.image}
              alt={productAlt(product)}
              fill
              priority={eagerImage}
              sizes="(max-width: 640px) 85vw, (max-width: 1024px) 50vw, 33vw"
              className={`${isPackshot(product.image) ? "object-contain" : "object-cover"} card-image-zoom`}
            />
          )}
        </Link>
        <button
          type="button"
          onClick={() => setQuickViewOpen(true)}
          aria-haspopup="dialog"
          className="absolute inset-x-3 bottom-3 h-11 rounded-full bg-charcoal/90 text-white text-xs font-semibold opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-primary-dark"
        >
          Quick View
        </button>
      </div>

      <div className="flex flex-col flex-1 min-w-0">
      <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-secondary-dark">Pickloo Family</p>
      <h3 className="mt-1 text-lg font-bold text-charcoal">
        <Link href={`/products/${product.slug}`} className="hover:text-primary-dark">
          {product.name}
        </Link>
      </h3>
      <p className="text-sm text-charcoal/65">{product.weightGrams}g · Chicken Pickle</p>
      <p className="mt-2">
        <span className="text-lg font-extrabold text-charcoal">{formatNpr(product.pricePaisa)}</span>
        {stockLabel && <span className="ml-2 text-xs font-bold text-primary-dark">{stockLabel}</span>}
      </p>
      {stockMessage && <p role="alert" className="mt-2 text-xs font-semibold text-primary-dark">{stockMessage}</p>}

      <div className="mt-4 flex items-center gap-2">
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
        <button
          type="button"
          disabled={outOfStock}
          onClick={handleAdd}
          className="cine-btn press flex-1 h-11 rounded-full bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
        >
          <AddToCartLabel added={added} outOfStock={outOfStock} preorder={isPreorder} />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setQuickViewOpen(true)}
          aria-haspopup="dialog"
          className="h-11 rounded-full border border-charcoal/20 text-charcoal text-sm font-semibold hover:border-primary-dark hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
        >
          Quick View
        </button>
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
          className="cine-btn press h-11 rounded-full border border-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-primary-dark text-sm font-semibold hover:bg-primary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
        >
          {isPreorder ? "Pre-order Now" : "Buy Now"}
        </button>
      </div>

      </div>
      {quickViewOpen && (
        <QuickView product={product} onClose={() => setQuickViewOpen(false)} />
      )}
    </motion.article>
  );
}
