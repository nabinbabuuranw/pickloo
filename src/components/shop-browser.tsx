"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, PRODUCTS, type Product } from "@/lib/products";
import { formatNpr } from "@/lib/money";
import { ProductCard } from "./product-card";
import { ScrollStagger, ScrollStaggerItem } from "./scroll-reveal";
import { EmptyState, inputClass } from "./ui";
import { useStore } from "./store-provider";
import type { SortId } from "@/lib/shop-sort";
import { useScrollFlag } from "./use-scroll-flag";
import { motion, useReducedMotion } from "motion/react";
import { MOTION, motionTransition } from "@/lib/motion";
import { useSlidingPill } from "@/components/motion/sliding-pill";

const PAGE_SIZE = 6;

export function ShopBrowser({
  initialQuery = "",
  wishlistOnly = false,
  initialSort = "featured",
  initialCategory = "all",
  products = PRODUCTS,
  categories = CATEGORIES,
}: {
  initialQuery?: string;
  wishlistOnly?: boolean;
  initialSort?: SortId;
  initialCategory?: string;
  products?: Product[];
  categories?: readonly { slug: string; name: string; description: string }[];
}) {
  const MAX_PRICE_PAISA = Math.max(...products.map((p) => p.pricePaisa), 0);
  const MIN_PRICE_PAISA = Math.min(...products.map((p) => p.pricePaisa), 0);
  const { wishlist, hydrated } = useStore();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<string>(initialCategory);
  const [sort, setSort] = useState<SortId>(initialSort);
  const [maxPrice, setMaxPrice] = useState(MAX_PRICE_PAISA);
  const [minPrice, setMinPrice] = useState(MIN_PRICE_PAISA);
  const [availability, setAvailability] = useState<"all" | "to-confirm" | "in-stock">("all");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [showWishlistOnly, setShowWishlistOnly] = useState(wishlistOnly);
  // Mobile: filters collapsed by default so products are not below the fold.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const reduced = useReducedMotion();
  // Committed filters only; search excluded so grid never re-enters while typing.
  const commitKey = `${category}|${availability}|${sort}|${minPrice}|${maxPrice}|${showWishlistOnly}`;
  const filterBarRef = useRef<HTMLDivElement>(null);
  // "Stuck" means the bar has reached its own sticky offset, which is the
  // resolved --header-h. Comparing the bar's rect to that offset is exact and
  // needs no hard-coded header height and no sentinel element.
  const readStuck = useCallback(() => {
    const el = filterBarRef.current;
    if (!el) return false;
    const offset = parseFloat(getComputedStyle(el).top) || 0;
    return el.getBoundingClientRect().top <= offset + 0.5;
  }, []);
  const filterBarStuck = useScrollFlag(readStuck);
  const layoutPill = useSlidingPill(layout === "grid" ? 0 : 1, "bg-charcoal");

  const inStockCount = products.filter((p) => p.stock != null && p.stock > 0).length;
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = products.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (p.pricePaisa > maxPrice || p.pricePaisa < minPrice) return false;
      // In-stock only when DB stock is set and positive; unknown stock
      // is never claimed as in stock.
      if (availability === "in-stock" && !(p.stock != null && p.stock > 0)) return false;
      if (availability === "to-confirm" && p.stock != null) return false;
      if (showWishlistOnly && !wishlist.includes(p.id)) return false;
      if (q && !`${p.name} ${p.weightGrams}g chicken pickle`.toLowerCase().includes(q)) return false;
      return true;
    });
    list = [...list];
    switch (sort) {
      case "price-asc": list.sort((a, b) => a.pricePaisa - b.pricePaisa); break;
      case "price-desc": list.sort((a, b) => b.pricePaisa - a.pricePaisa); break;
      case "weight-asc": list.sort((a, b) => a.weightGrams - b.weightGrams); break;
      case "weight-desc": list.sort((a, b) => b.weightGrams - a.weightGrams); break;
      case "name": list.sort((a, b) => a.name.localeCompare(b.name)); break;
      default: break;
    }
    return list;
  }, [products, query, category, sort, maxPrice, minPrice, availability, showWishlistOnly, showWishlistOnly ? wishlist : null]);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [query, category, sort, maxPrice, minPrice, availability, showWishlistOnly]);

  const filtersActive =
    query !== "" || category !== "all" || sort !== "featured" ||
    maxPrice !== MAX_PRICE_PAISA || minPrice !== MIN_PRICE_PAISA ||
    availability !== "all" || showWishlistOnly;

  function clearFilters() {
    setQuery(""); setCategory("all"); setSort("featured");
    setMaxPrice(MAX_PRICE_PAISA); setMinPrice(MIN_PRICE_PAISA);
    setAvailability("all"); setShowWishlistOnly(false);
  }

  const visible = results.slice(0, visibleCount);

  const activeFilterCount =
    (category !== "all" ? 1 : 0) + (availability !== "all" ? 1 : 0) +
    (sort !== "featured" ? 1 : 0) +
    (maxPrice !== MAX_PRICE_PAISA || minPrice !== MIN_PRICE_PAISA ? 1 : 0) +
    (showWishlistOnly ? 1 : 0);
  return (
    <div>
      <div
        ref={filterBarRef}
        data-stuck={filterBarStuck ? "true" : undefined}
        className={`shelf-shopbar sticky top-[var(--header-h,68px)] z-30 -mx-4 mb-4 px-4 pt-2 pb-1 transition-[background-color,box-shadow] duration-200 sm:-mx-6 sm:px-6 md:hidden ${
          filterBarStuck ? "bg-warm shadow-[0_6px_16px_rgb(37_37_37/0.08)]" : "bg-transparent"
        }`}
      >
        <div className="shelf-rail no-scrollbar" role="group" aria-label="Category">
          {[{ slug: "all", name: "All jars" }, ...categories].map((c) => (
            <button key={c.slug} type="button" aria-pressed={category === c.slug}
              onClick={() => setCategory(c.slug)}
              className={`shelf-chip ${category === c.slug ? "shelf-chip-active" : ""}`}>
              {c.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="shop-filters"
          onClick={() => setFiltersOpen((open) => !open)}
          className="flex min-h-11 w-full items-center justify-between rounded-full border border-charcoal/25 bg-white px-5 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary-dark"
        >
          <span>Filters{activeFilterCount ? ` (${activeFilterCount} active)` : ""}</span>
          <span aria-hidden="true">{filtersOpen ? "▴" : "▾"}</span>
        </button>
      </div>
      <div id="shop-filters" className={`shelf-filters bg-white rounded-[2rem] border border-line shadow-card p-5 gap-4 md:grid md:grid-cols-2 xl:grid-cols-6 ${filtersOpen ? "grid motion-fade-rise" : "hidden"}`}>
        <div className="xl:col-span-2">
          <label htmlFor="shop-search" className="block text-sm font-semibold mb-1.5">Search</label>
          <input
            id="shop-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products…"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="shop-category" className="block text-sm font-semibold mb-1.5">Category</label>
          <select id="shop-category" value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="shop-availability" className="block text-sm font-semibold mb-1.5">Availability</label>
          <select id="shop-availability" value={availability} onChange={(e) => setAvailability(e.target.value as typeof availability)} className={inputClass}>
            <option value="all">All availability</option>
            <option value="to-confirm">Availability to confirm</option>
            <option value="in-stock">In stock (confirmed)</option>
          </select>
        </div>
        <div>
          <label htmlFor="shop-sort" className="block text-sm font-semibold mb-1.5">Sort by</label>
          <select id="shop-sort" value={sort} onChange={(e) => setSort(e.target.value as SortId)} className={inputClass}>
            <option value="featured">Featured</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="weight-asc">Weight: small to large</option>
            <option value="weight-desc">Weight: large to small</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
        <div>
          <label htmlFor="shop-max-price" className="block text-sm font-semibold mb-1.5">
            Max price: {formatNpr(maxPrice)}
          </label>
          <input
            id="shop-max-price"
            type="range"
            min={MIN_PRICE_PAISA}
            max={MAX_PRICE_PAISA}
            step={500}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="w-full accent-primary-dark py-2.5"
          />
          <label htmlFor="shop-min-price" className="block text-sm font-semibold mb-1.5">
            Min price: {formatNpr(minPrice)}
          </label>
          <input
            id="shop-min-price"
            type="range"
            min={MIN_PRICE_PAISA}
            max={MAX_PRICE_PAISA}
            step={500}
            value={minPrice}
            onChange={(e) => setMinPrice(Math.min(Number(e.target.value), maxPrice))}
            className="w-full accent-primary-dark py-2.5"
          />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium md:col-span-2 xl:col-span-6">
          <input
            type="checkbox"
            checked={showWishlistOnly}
            onChange={(e) => setShowWishlistOnly(e.target.checked)}
            className="w-4 h-4 accent-primary-dark"
          />
          Show wishlist only
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p className="text-sm text-charcoal/75" role="status">
          Showing {visible.length} of {results.length} product{results.length === 1 ? "" : "s"}
          {showWishlistOnly && hydrated && wishlist.length === 0 ? " — your wishlist is empty" : ""}
          {availability === "in-stock" && inStockCount === 0 ? " — stock is not confirmed for any product yet" : ""}
        </p>
        {filtersActive && (
          <button type="button" onClick={clearFilters} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-dark underline focus-visible:outline-2 focus-visible:outline-primary-dark">
            Clear all filters
          </button>
        )}
        <div ref={(el) => { layoutPill.containerRef.current = el; }} className="relative ml-auto flex rounded-full border border-charcoal/20 bg-white" role="group" aria-label="Layout">
          {layoutPill.pill}
          {(["grid", "list"] as const).map((mode, modeIndex) => (
            <button
              key={mode}
              ref={layoutPill.setItemRef(modeIndex)}
              type="button"
              aria-pressed={layout === mode}
              onClick={() => setLayout(mode)}
              className={`relative z-10 min-h-11 rounded-full px-4 py-2 text-sm font-semibold capitalize transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary-dark ${layout === mode ? "text-white" : "hover:text-primary-dark"}`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {results.length === 0 ? (
        <div className="mt-4 motion-fade-rise">
          <EmptyState
            title={availability === "in-stock" && inStockCount === 0 ? "Stock is not confirmed yet" : "No products match"}
            message={availability === "in-stock" && inStockCount === 0
              ? "We count stock by hand, so no jar is marked in stock yet. Everything in the range is still orderable, and we confirm availability by phone before dispatch."
              : "Try a different search, category or price range."}
            actionHref="/shop"
            actionLabel={availability === "in-stock" && inStockCount === 0 ? "Show all jars" : "Browse all products"}
          />
        </div>
      ) : (
        <>
          <div className="skeleton-crossfade"><motion.div key={commitKey} initial={reduced ? false : { opacity: 0.7 }} animate={{ opacity: 1 }} transition={motionTransition(MOTION.crossfadeDurationS, reduced)}>
          <ScrollStagger className={layout === "grid" ? "shelf-grid mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" : "mt-3 grid gap-4"}>
            {visible.map((product, i) => (
              <ScrollStaggerItem key={product.id}><ProductCard product={product} layout={layout} eagerImage={i === 0} staticMorph /></ScrollStaggerItem>
            ))}
          </ScrollStagger>
          </motion.div></div>
          {visibleCount < results.length && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="h-12 px-8 rounded-full border border-primary-dark text-primary-dark font-semibold hover:bg-primary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
              >
                Load More Products
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
