"use client";

import { useReducedMotion } from "motion/react";
import { useState } from "react";
import { hapticTick } from "@/lib/haptic";
import { formatNpr } from "@/lib/money";
import { useSlidingPill } from "./motion/sliding-pill";
import { MorphLink } from "./motion/morph-link";

export type SizeOption = {
  id: string;
  slug: string;
  weightGrams: number;
  pricePaisa: number;
};

/**
 * Jar size selector that snaps to every size.
 *
 * The row is a scroll-snap strip (each size is a snap point), and the
 * charcoal pill slides/springs to the tapped size immediately — before the
 * navigation to that size's product page commits — so the tap feels like
 * the selector snapped onto the size. A light haptic tick (10ms) fires on
 * the change tap only: never on load, never under reduced motion, and
 * only where navigator.vibrate exists. Semantics stay honest: these are
 * links to each size's own page, current size carries aria-current.
 */
export function SizeSnap({
  options,
  currentId,
}: {
  options: SizeOption[];
  currentId: string;
}) {
  const reduced = useReducedMotion();
  const currentIndex = Math.max(0, options.findIndex((o) => o.id === currentId));
  const [activeIndex, setActiveIndex] = useState(currentIndex);
  const { containerRef, setItemRef, pill } = useSlidingPill(activeIndex);

  function snapTo(index: number, el: HTMLElement) {
    if (index === activeIndex) return;
    setActiveIndex(index);
    hapticTick(reduced);
    el.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      inline: "center",
      block: "nearest",
    });
  }

  return (
    <div
      ref={containerRef as React.RefObject<HTMLDivElement>}
      role="group"
      aria-labelledby="size-label"
      data-size-snap
      className="no-scrollbar relative mt-2 flex snap-x snap-mandatory gap-2 overflow-x-auto py-0.5"
    >
      {pill}
      {options.map((p, i) => {
        const isCurrent = p.id === currentId;
        const isActive = i === activeIndex;
        const className = `relative z-10 min-w-0 flex-1 snap-center rounded-full border px-1 py-2.5 text-center whitespace-nowrap text-[13px] font-semibold transition-colors duration-200 motion-reduce:transition-none ${
          isActive
            ? "border-charcoal text-white"
            : "border-charcoal/20 bg-white hover:border-primary-dark hover:text-primary-dark"
        }`;
        const label = `${p.weightGrams} gm · ${formatNpr(p.pricePaisa)}`;
        return isCurrent ? (
          <span
            key={p.id}
            ref={setItemRef(i)}
            aria-current="true"
            data-size-option={p.weightGrams}
            className={className}
          >
            {label}
          </span>
        ) : (
          <MorphLink
            key={p.id}
            slug={p.slug}
            href={`/products/${p.slug}`}
            ref={setItemRef(i) as React.Ref<HTMLAnchorElement>}
            data-size-option={p.weightGrams}
            onClick={(event) => snapTo(i, event.currentTarget)}
            className={`${className} focus-visible:outline-2 focus-visible:outline-primary-dark`}
          >
            {label}
          </MorphLink>
        );
      })}
    </div>
  );
}
