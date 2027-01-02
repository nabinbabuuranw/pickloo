"use client";
import { FadeImage } from "@/components/motion/fade-image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/components/store-provider";
import { btnGhost, btnPrimary, Card, DashboardShell, Skeleton } from "@/components/dashboard";
import { wishlistEntries } from "@/lib/cart-logic";
import { formatNpr } from "@/lib/money";
import { purchaseState } from "@/lib/preorder";
import { MorphLink } from "@/components/motion/morph-link";
import { MorphPhoto } from "@/components/motion/morph-photo";

export default function WishlistPage() {
  const { wishlist, toggleWishlist, addToCart, hydrated, catalogue, catalogueLoaded } = useStore();
  const [addMessage, setAddMessage] = useState<{ id: string; text: string } | null>(null);
  // Saved ids resolved against the store provider's catalogue: live DB
  // name/price/image/slug/stock once /api/products lands, static code
  // fallback before that / on fetch failure. Archived or missing jars
  // stay visible as unavailable instead of vanishing or selling at a
  // stale static price.
  const entries = useMemo(
    () => wishlistEntries(catalogue, wishlist, catalogueLoaded),
    [catalogue, wishlist, catalogueLoaded],
  );

  return (
    <DashboardShell kind="account" title="Wishlist">
      {!hydrated ? <Skeleton /> : wishlist.length === 0 ? (
        <Card><p className="font-bold text-lg">Your wishlist is empty</p>
          <p className="text-charcoal/65 mt-2">Tap the heart on any product to save it here (this device only until accounts are live).</p>
          <Link href="/shop" className="inline-block mt-4 font-semibold text-primary-dark">Browse products →</Link></Card>
      ) : entries.length === 0 ? (
        // Saved jars exist but none resolve against the static fallback
        // yet (DB-only ids, catalogue still loading) — never claim the
        // wishlist is empty; it swaps live when the catalogue lands.
        <Skeleton />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {entries.map((entry) => {
            const p = entry.product;
            if (entry.unavailable || !p) {
              return (
                <Card key={entry.productId}>
                  <div className="relative block aspect-[4/3] overflow-hidden rounded-2xl bg-white">
                    {p?.image && (
                      <FadeImage src={p.image} alt={p.imageAlt} fill sizes="(max-width: 640px) 90vw, 320px" className="object-contain opacity-50 grayscale" />
                    )}
                  </div>
                  <h2 className="font-extrabold mt-4">{p?.name ?? entry.productId}</h2>
                  <p className="text-sm text-charcoal/65">
                    {p ? `${p.weightGrams} gm · ` : ""}No longer available
                  </p>
                  <div className="flex gap-2 mt-4">
                    <button className={btnGhost} onClick={() => toggleWishlist(entry.productId)}>Remove</button>
                  </div>
                </Card>
              );
            }
            const purchase = purchaseState({
              stock: p.stock ?? null,
              lowStockThreshold: p.lowStockThreshold,
              allowPreorder: p.allowPreorder,
              preorderDispatchDate: p.preorderDispatchDate,
            });
            return (
              <Card key={p.id}><div data-morph-root>
                <MorphLink slug={p.slug} href={`/products/${p.slug}`} aria-label={`View ${p.name}`} className="relative block aspect-[4/3] overflow-hidden rounded-2xl bg-white"><MorphPhoto slug={p.slug} className="absolute inset-0 block">
                  {p.image
                    ? <FadeImage src={p.image} alt={p.imageAlt} fill sizes="(max-width: 640px) 90vw, 320px" className="object-contain" />
                    : <span className="grid h-full place-items-center text-sm font-semibold text-charcoal/50">Pickloo</span>}
                </MorphPhoto></MorphLink>
                <h2 className="font-extrabold mt-4"><MorphLink slug={p.slug} href={`/products/${p.slug}`} className="hover:text-primary-dark">{p.name}</MorphLink></h2>
                <p className="text-sm text-charcoal/65">{p.weightGrams} gm · {formatNpr(p.pricePaisa)}
                  {purchase.badge && (purchase.kind === "low" || purchase.kind === "out-preorder") && (
                    <span className="ml-2 font-bold text-primary-dark">{purchase.badge}</span>
                  )}
                </p>
                {addMessage?.id === p.id && (
                  <p role="alert" className="mt-2 text-xs font-semibold text-primary-dark">{addMessage.text}</p>
                )}
                <div className="flex gap-2 mt-4">
                  <button
                    className={btnPrimary}
                    disabled={!purchase.purchasable}
                    onClick={() => {
                      const result = addToCart(p.id, 1, {
                        preorder: purchase.isPreorder,
                        preorderDispatchDate: purchase.dispatchDate,
                        maxQuantity: purchase.maxQuantity,
                      });
                      setAddMessage(result.message ? { id: p.id, text: result.message } : null);
                    }}
                  >
                    {purchase.label}
                  </button>
                  <button className={btnGhost} onClick={() => toggleWishlist(p.id)}>Remove</button>
                </div></div>
              </Card>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
