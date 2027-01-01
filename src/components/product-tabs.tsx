"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { foodInfoRows, type Product } from "@/lib/products";
import { SITE } from "@/lib/site";
import { useSlidingPill } from "@/components/motion/sliding-pill";

const ALL_TABS = ["Description", "Specifications", "Ingredients & Storage", "Delivery & Returns"] as const;

/**
 * Product information tabs (Phase 3). Verified facts only —
 * Food-info fields render only when filled; never invented.
 */
export function ProductTabs({ product }: { product: Product }) {
  const foodRows = foodInfoRows(product);
  const TABS = ALL_TABS.filter((t) => t !== "Ingredients & Storage" || foodRows.length > 0);
  const [activeIndex, setActiveIndex] = useState(0);
  const active = Math.min(activeIndex, TABS.length - 1);
  const setActive = setActiveIndex;
  const activeTab = TABS[active];
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { containerRef, setItemRef, pill } = useSlidingPill(active, "bg-charcoal");

  function onKeyDown(e: React.KeyboardEvent) {
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (active + 1) % TABS.length;
    if (e.key === "ArrowLeft") next = (active - 1 + TABS.length) % TABS.length;
    if (next !== null) {
      e.preventDefault();
      setActive(next);
      tabRefs.current[next]?.focus();
    }
  }

  return (
    <section className="mt-14" aria-label="Product information">
      <div ref={(el) => { containerRef.current = el; }} role="tablist" aria-label="Product details" className="relative flex flex-wrap gap-2" onKeyDown={onKeyDown}>
        {pill}
        {TABS.map((label, i) => (
          <button
            key={label}
            ref={(el) => { tabRefs.current[i] = el; setItemRef(i)(el); }}
            role="tab"
            id={`product-tab-${i}`}
            aria-selected={active === i}
            aria-controls={`product-panel-${i}`}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            className={`relative z-10 min-h-11 rounded-full px-5 py-2.5 text-sm font-semibold border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary-dark ${
              active === i
                ? "text-white border-transparent"
                : "text-charcoal border-charcoal/20 hover:border-primary-dark hover:text-primary-dark"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`product-panel-${active}`}
        aria-labelledby={`product-tab-${active}`}
        className="mt-4 bg-white rounded-[2rem] border border-line shadow-card p-6 sm:p-8 text-charcoal/75 leading-relaxed"
      >
        {activeTab === "Description" && (
          <div>
            <p>{product.description}</p>
            <p className="mt-3">
              Pickloo is a small-batch, handcrafted chicken pickle from {SITE.location}.
              {" "}{SITE.tagline}
            </p>
          </div>
        )}
        {activeTab === "Specifications" && (
          <dl className="divide-y divide-charcoal/10 text-sm">
            {[
              ["Product", `${product.name} ${product.weightGrams} gm`],
              ["Net weight", product.food?.netWeight?.trim() || `${product.weightGrams} gm`],
              ["Category", "Pickloo Family (chicken pickle)"],
              ["Brand", "PICKLOO"],
              ["Made in", SITE.location],
              ...(product.sku?.trim() ? [["SKU", product.sku.trim()]] : []),
              ["Availability", product.stock == null ? "Confirmed on call" : product.stock > 0 ? "In stock" : "Out of stock"],
            ].map(([term, value]) => (
              <div key={term} className="flex justify-between gap-4 py-3">
                <dt className="text-charcoal/65">{term}</dt>
                <dd className="font-medium text-right">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {activeTab === "Ingredients & Storage" && (
          <div>
            <dl className="divide-y divide-charcoal/10 text-sm">
              {foodRows.map((row) => (
                <div key={row.label} className="flex justify-between gap-4 py-3">
                  <dt className="text-charcoal/65">{row.label}</dt>
                  <dd className="font-medium text-right">{row.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3">
              Questions before ordering? Call{" "}
              <a href={SITE.phoneHref} className="font-semibold underline">{SITE.phoneDisplay}</a>{" "}
              or email{" "}
              <a href={`mailto:${SITE.email}`} className="font-semibold underline">{SITE.email}</a>.
            </p>
          </div>
        )}
        {activeTab === "Delivery & Returns" && (
          <div>
            <ul className="list-disc pl-5 space-y-2">
              <li>Cash on Delivery (COD) — pay in cash when your order arrives.</li>
              <li>Delivery charge is shown at checkout for your district and area and added to your order total. See the <Link href="/delivery" className="font-semibold text-primary-dark underline">Delivery Areas &amp; Fees</Link> page for the full list; where no area fee applies yet, it is confirmed by phone before dispatch.</li>
              <li>Online payments (eSewa / Khalti / Fonepay) are not available.</li>
            </ul>
            <p className="mt-4 flex flex-wrap gap-4">
              <Link href="/shipping" className="font-semibold text-primary-dark underline">Shipping information</Link>
              <Link href="/returns" className="font-semibold text-primary-dark underline">Returns information</Link>
              <Link href="/track-order" className="font-semibold text-primary-dark underline">Track your order</Link>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
