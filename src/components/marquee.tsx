"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Seamless infinite strip.
 *
 * - N identical copies, animated by one linear CSS translate of exactly
 *   one copy width, so the loop has no seam and no JavaScript runs per
 *   frame.
 * - The duration is derived from the measured copy width, so the speed is
 *   the same pixels per second no matter how many words are in the strip
 *   or how wide the screen is.
 * - Enough copies are rendered to cover the viewport plus one, so a wide
 *   screen never shows a gap.
 * - The animation only runs while the strip is on screen and the tab is
 *   visible.
 */
export function Marquee({
  items,
  speed = 40,
  direction = "left",
  gapRem = 2,
  className = "",
  itemClassName = "",
  separator = "·",
}: {
  items: ReactNode[];
  /** Pixels per second. 30 to 60 reads as calm; above 80 is a ticker. */
  speed?: number;
  direction?: "left" | "right";
  gapRem?: number;
  className?: string;
  itemClassName?: string;
  /** Decorative divider rendered after every item. */
  separator?: string;
}) {
  const reduced = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const [copies, setCopies] = useState(2);
  const [durationS, setDurationS] = useState(30);
  const [playing, setPlaying] = useState(false);

  // Measure one copy once, and again only when the wrapper resizes.
  useEffect(() => {
    if (reduced) return;
    const wrap = wrapRef.current;
    const copy = copyRef.current;
    if (!wrap || !copy) return;

    const measure = () => {
      const copyWidth = copy.scrollWidth;
      if (!copyWidth || !wrap.clientWidth) return;
      const needed = Math.max(2, Math.ceil(wrap.clientWidth / copyWidth) + 1);
      setCopies(needed);
      setDurationS(Math.round((copyWidth / speed) * 100) / 100);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [reduced, speed]);

  // Run only while visible: off screen it is paused, not merely invisible.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || reduced) return;
    let onScreen = false;
    let tabVisible = !document.hidden;
    const sync = () => setPlaying(onScreen && tabVisible);
    const io = new IntersectionObserver(
      ([entry]) => { onScreen = entry.isIntersecting; sync(); },
      { rootMargin: "120px" },
    );
    io.observe(wrap);
    const onVisibility = () => { tabVisible = !document.hidden; sync(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reduced]);

  // Reduced motion: a static, wrapped, readable row. No copies, no animation.
  if (reduced) {
    return (
      <div className={className}>
        <div className={`flex flex-wrap items-center gap-x-6 gap-y-2 ${itemClassName}`}>
          {items.map((item, i) => (
            <span key={i} className="inline-flex items-center gap-6">
              <span>{item}</span>
              <span aria-hidden="true" className="text-brand-yellow">{separator}</span>
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className={`overflow-hidden ${className}`} aria-hidden="true">
      <div
        className="marquee-track"
        data-playing={playing}
        style={{
          "--marquee-copies": copies,
          "--marquee-duration": `${durationS}s`,
          "--marquee-gap": `${gapRem}rem`,
          animationDirection: direction === "left" ? "normal" : "reverse",
        } as CSSProperties}
      >
        {Array.from({ length: copies }).map((_, c) => (
          <div
            key={c}
            ref={c === 0 ? copyRef : undefined}
            className="marquee-copy"
            aria-hidden="true"
          >
            {items.map((item, i) => (
              <span key={i} className={`inline-flex items-center gap-[var(--marquee-gap,2rem)] ${itemClassName}`}>
                <span>{item}</span>
                <span aria-hidden="true" className="text-brand-yellow">{separator}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
