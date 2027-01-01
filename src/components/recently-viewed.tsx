"use client";

import { useEffect, useMemo, useState } from "react";
import { recentlyViewedProducts } from "@/lib/cart-logic";
import { useStore } from "./store-provider";
import { ProductCard } from "./product-card";

const KEY = "pickloo-recently-viewed";

/**
 * Recently viewed jars (Phase 3), stored only in this browser's
 * localStorage. Records the current product and shows the others
 * viewed, resolved against the live catalogue from the store
 * provider (DB price/name/image; archived/missing jars drop out
 * instead of rendering stale static cards). Before /api/products
 * lands the static fallback catalogue is used, then it swaps live.
 */
export function RecentlyViewed({ currentId }: { currentId: string }) {
  const { catalogue } = useStore();
  const [viewedIds, setViewedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      const ids = Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string")
        : [];
      setViewedIds(ids);
      const next = [currentId, ...ids.filter((id) => id !== currentId)].slice(0, 6);
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* localStorage unavailable — section simply stays hidden */
    }
  }, [currentId]);

  const items = useMemo(
    () => recentlyViewedProducts(catalogue, viewedIds, currentId),
    [catalogue, viewedIds, currentId],
  );

  if (items.length === 0) return null;

  return (
    <section className="mt-14" aria-labelledby="recently-viewed-heading">
      <h2 id="recently-viewed-heading" className="text-2xl font-extrabold text-charcoal">
        Recently Viewed
      </h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
