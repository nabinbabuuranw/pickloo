"use client";

import { useEffect, useId, useRef, useState } from "react";

const HEART = "M12 20.5C7 16.5 3.5 13.2 3.5 9.3A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 3.3c0 3.9-3.5 7.2-8.5 11.2Z";

/** Wishlist heart that fills bottom-up like liquid, then one soft bounce.
 *  Unlike drains the level back down. Reduced motion: instant, no bounce. */
export function LiquidHeart({ filled, className = "h-5 w-5" }: { filled: boolean; className?: string }) {
  const clipId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const prev = useRef(filled);
  const [bounce, setBounce] = useState(false);

  useEffect(() => {
    if (prev.current === filled) return;
    prev.current = filled;
    if (!filled) return;
    setBounce(true);
    const id = window.setTimeout(() => setBounce(false), 750);
    return () => window.clearTimeout(id);
  }, [filled]);

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      data-liquid-heart={filled ? "filled" : "empty"}
      className={`${className} ${bounce ? "liquid-heart-bounce" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    >
      <defs>
        <clipPath id={clipId}><path d={HEART} /></clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {/* Wavy liquid surface; level rises from below the heart to cover it. */}
        <path
          data-liquid-level
          d="M0 5 Q3 3.6 6 5 T12 5 T18 5 T24 5 V24 H0 Z"
          fill="currentColor"
          stroke="none"
          style={{ transform: filled ? "translateY(0)" : "translateY(21px)" }}
        />
      </g>
      <path d={HEART} fill="none" />
    </svg>
  );
}
