"use client";
import { FadeImage } from "@/components/motion/fade-image";
import Link from "next/link";
import { useStore } from "@/components/store-provider";
import { btnGhost, btnPrimary, Card, DashboardShell, Skeleton } from "@/components/dashboard";
import { getProductById } from "@/lib/products";
import { formatNpr } from "@/lib/money";
import { MorphLink } from "@/components/motion/morph-link";
import { MorphPhoto } from "@/components/motion/morph-photo";

export default function WishlistPage() {
  const { wishlist, toggleWishlist, addToCart, hydrated } = useStore();
  const items = wishlist.map(getProductById).filter(Boolean);
  return (
    <DashboardShell kind="account" title="Wishlist">
      {!hydrated ? <Skeleton /> : items.length === 0 ? (
        <Card><p className="font-bold text-lg">Your wishlist is empty</p>
          <p className="text-charcoal/65 mt-2">Tap the heart on any product to save it here (this device only until accounts are live).</p>
          <Link href="/shop" className="inline-block mt-4 font-semibold text-primary-dark">Browse products →</Link></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((p) => p && (
            <Card key={p.id}><div data-morph-root>
              <MorphLink slug={p.slug} href={`/products/${p.slug}`} aria-label={`View ${p.name}`} className="relative block aspect-[4/3] overflow-hidden rounded-2xl bg-white"><MorphPhoto slug={p.slug} className="absolute inset-0 block">
                <FadeImage src={p.image} alt={p.imageAlt} fill sizes="(max-width: 640px) 90vw, 320px" className="object-contain" /></MorphPhoto></MorphLink>
              <h2 className="font-extrabold mt-4"><MorphLink slug={p.slug} href={`/products/${p.slug}`} className="hover:text-primary-dark">{p.name}</MorphLink></h2>
              <p className="text-sm text-charcoal/65">{p.weightGrams} gm · {formatNpr(p.pricePaisa)}</p>
              <div className="flex gap-2 mt-4">
                <button className={btnPrimary} onClick={() => addToCart(p.id)}>Add to cart</button>
                <button className={btnGhost} onClick={() => toggleWishlist(p.id)}>Remove</button>
              </div></div>
            </Card>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
