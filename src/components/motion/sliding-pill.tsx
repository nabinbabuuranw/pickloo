"use client";

import { motion, useReducedMotion } from "motion/react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";

export type PillRect = { x: number; y: number; width: number; height: number };

/**
 * One pill that slides between segmented tabs.
 *
 * The indicator is absolutely positioned inside a `relative` container and
 * animated with transform (x/y) plus width/height to the measured box of the
 * active item, so wrapped rows (product tabs on a phone) slide diagonally to
 * the right row instead of jumping. Measurement uses offset* values, which
 * are layout pixels relative to the container and unaffected by transforms
 * on the pill itself. A ResizeObserver on the container and every item
 * re-measures on resize/font-load, so the pill never strands at a stale
 * position. First paint places it directly (initial={false}); only a change
 * of the active item springs, ~300ms. Reduced motion: instant.
 */
export function useSlidingPill(activeIndex: number, pillClassName = "bg-charcoal") {
  const containerRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const [rect, setRect] = useState<PillRect | null>(null);
  const reduced = useReducedMotion();

  const measure = useCallback(() => {
    const el = itemRefs.current[activeIndex];
    // Guard hidden: no active item, or it is display:none (desktop-only
    // nav item on a phone, search-expanded shrink) — hide the pill
    // rather than stranding it at a stale/zero box.
    if (!el || el.offsetWidth === 0 || el.offsetHeight === 0) {
      setRect(null);
      return;
    }
    const next = {
      x: el.offsetLeft,
      y: el.offsetTop,
      width: el.offsetWidth,
      height: el.offsetHeight,
    };
    setRect((prev) =>
      prev && prev.x === next.x && prev.y === next.y && prev.width === next.width && prev.height === next.height
        ? prev
        : next,
    );
  }, [activeIndex]);

  useLayoutEffect(() => {
    measure();
    const raf = requestAnimationFrame(measure);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro) {
      if (containerRef.current) ro.observe(containerRef.current);
      itemRefs.current.forEach((el) => el && ro.observe(el));
    }
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  const setItemRef = useCallback(
    (index: number) =>
      (el: HTMLElement | null) => {
        itemRefs.current[index] = el;
      },
    [],
  );

  const pill = rect ? (
    <motion.span
      aria-hidden="true"
      data-sliding-pill
      className={`pointer-events-none absolute left-0 top-0 rounded-full ${pillClassName}`}
      initial={false}
      animate={{ x: rect.x, y: rect.y, width: rect.width, height: rect.height }}
      transition={
        reduced
          ? { duration: 0 }
          : { type: "spring", duration: 0.3, bounce: 0.12 }
      }
    />
  ) : null;

  return { containerRef, setItemRef, pill, rect };
}
