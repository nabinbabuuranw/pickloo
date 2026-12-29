"use client";
import { useEffect, useState } from "react";

/**
 * One passive scroll listener, coalesced into one requestAnimationFrame read.
 * `read` must be stable (wrap it in useCallback with []), cheap, and return a
 * boolean; state only changes when that boolean flips, so scrolling never
 * re-renders the component unless the flag actually changes.
 */
export function useScrollFlag(read: () => boolean): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let raf = 0;
    const run = () => { raf = 0; setOn(read()); };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(run); };
    run();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [read]);
  return on;
}
