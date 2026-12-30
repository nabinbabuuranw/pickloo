"use client";

import { ViewTransition, useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { productViewTransitionName } from "@/lib/motion";
import { MORPH_EVENT, type MorphDetail } from "./product-morph";

/**
 * A tappable product photo. Carries no view-transition name until tapped;
 * then it takes the slug's name (committed synchronously, before the
 * navigation transition starts) so React pairs it with the product
 * gallery's big photo. Every other photo clears its name.
 */
export function MorphPhoto({
  slug,
  className,
  staticName = false,
  children,
}: {
  slug: string;
  className?: string;
  /** Always named: only where each slug renders once (shop/search grids),
   *  so the reverse morph back to the grid pairs too. */
  staticName?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    function onMorph(event: Event) {
      const { el } = (event as CustomEvent<MorphDetail>).detail;
      const mine = el === ref.current;
      flushSync(() => setActive(mine));
    }
    window.addEventListener(MORPH_EVENT, onMorph);
    return () => window.removeEventListener(MORPH_EVENT, onMorph);
  }, []);

  const photo = (
    <span ref={ref} data-morph-photo={slug} className={className}>
      {children}
    </span>
  );
  return active || staticName ? (
    <ViewTransition
      name={productViewTransitionName(slug)}
      share="product-morph"
      default="none"
    >
      {photo}
    </ViewTransition>
  ) : (
    photo
  );
}
