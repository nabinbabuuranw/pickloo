"use client";

import { useEffect, useState } from "react";
import { PRODUCTS, type Product } from "@/lib/products";
import { ProductCard } from "./product-card";

const KEY = "pickloo-recently-viewed";

/**
 * Recently viewed jars (Phase 3), stored only in this browser's
 * localStorage. Records the current product and shows the others viewed.
 */
export function RecentlyViewed({ currentId }: { currentId: string }) {
  const [items, setItems] = useState<Product[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      const ids: string[] = raw ? (JSON.parse(raw) as string[]) : [];
      const others = ids
        .filter((id) => id !== currentId)
        .map((id) => PRODUCTS.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 3);
      setItems(others);
      const next = [currentId, ...ids.filter((id) => id !== currentId)].slice(0, 6);
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* localStorage unavailable — section simply stays hidden */
    }
  }, [currentId]);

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
