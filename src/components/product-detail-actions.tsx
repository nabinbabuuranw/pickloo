"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Product } from "@/lib/products";
import { formatNpr } from "@/lib/money";
import { useStore } from "./store-provider";
import { AddToCartLabel } from "./motion/add-to-cart-label";
import { maxQuantityForStock, storefrontStockLabel } from "@/lib/stock";
import { useLiveStock } from "./live-refresh";

export function ProductDetailActions({ product }: { product: Product }) {
  const { addToCart, toggleWishlist, isWishlisted, cartDrawerOpen } = useStore();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [stockMessage, setStockMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const wishlisted = isWishlisted(product.id);
  const live = useLiveStock(product.slug, { stock: product.stock ?? null, lowStockThreshold: product.lowStockThreshold });
  const outOfStock = live.stock != null && live.stock <= 0;
  const stockLabel = storefrontStockLabel(live.stock, live.lowStockThreshold);
  const maxQuantity = maxQuantityForStock(live.stock);

  function handleAdd() {
    const result = addToCart(product.id, quantity);
    setStockMessage(result.message ?? "");
    if (result.ok) {
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1800);
    }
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
        <button
          type="button"
          disabled={outOfStock}
          onClick={handleAdd}
          className="h-12 px-7 rounded-full bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
        >
          <AddToCartLabel added={added} outOfStock={outOfStock} addedLabel="Added to Cart ✓" />
        </button>
        <button
          type="button"
          disabled={outOfStock}
          onClick={() => {
            const r = addToCart(product.id, quantity, { openDrawer: false });
            if (!r.ok) { setStockMessage(r.message ?? ""); return; }
            router.push("/checkout");
          }}
          className="h-12 px-7 rounded-full bg-charcoal-deep disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal-deep"
        >
          Buy Now
        </button>
      </div>
      {stockLabel && !outOfStock && stockLabel !== "In stock" && (
        <p className="mt-3 text-sm font-bold text-warning">{stockLabel}{stockLabel.startsWith("Only") ? " — order soon." : " — limit 10 per order."}</p>
      )}
      {stockMessage && <p role="alert" className="mt-2 text-sm font-semibold text-primary-dark">{stockMessage}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-pressed={wishlisted}
          className="rounded-full border border-charcoal/25 bg-white px-5 py-2.5 text-sm font-semibold hover:border-primary-dark hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-primary-dark"
        >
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
          <span className="self-center text-sm text-charcoal/60" role="status">{shareMessage}</span>
        )}
      </div>
      {/* Sticky mobile add-to-cart bar */}
      <div className={`fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 lg:hidden ${cartDrawerOpen ? "hidden" : ""} bg-white shadow-dialog border-t border-line px-4 py-3 flex items-center gap-3`}>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{product.name} {product.weightGrams}g</p>
          <p className="text-sm font-extrabold text-primary-dark">{formatNpr(product.pricePaisa)}</p>
        </div>
        <button
          type="button"
          disabled={outOfStock}
          onClick={handleAdd}
          className="ml-auto h-11 px-6 rounded-full bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold shrink-0 hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
        >
          <AddToCartLabel added={added} outOfStock={outOfStock} />
        </button>
      </div>
    </div>
  );
}
