"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SkeletonStats, SkeletonTable } from "./skeleton";

/**
 * True only after `delayMs` of continuous activity, then held for at least
 * `minVisibleMs` once it has been shown. Fast loads never flash; a load that
 * does show a skeleton cannot take it away again within the minimum.
 * Returning `show` (not `active && show`) is what lets the minimum hold
 * after `active` goes false; with minVisibleMs=0 it clears immediately.
 */
export function useDelayedFlag(active: boolean, delayMs = 150, minVisibleMs = 0): boolean {
  const [show, setShow] = useState(false);
  const shownAt = useRef(0);
  const wasShown = useRef(false);
  useEffect(() => {
    if (active) {
      if (wasShown.current) return;
      const t = window.setTimeout(() => {
        wasShown.current = true;
        shownAt.current = Date.now();
        setShow(true);
      }, delayMs);
      return () => window.clearTimeout(t);
    }
    if (!wasShown.current) { setShow(false); return; }
    const rest = Math.max(0, minVisibleMs - (Date.now() - shownAt.current));
    const t = window.setTimeout(() => {
      wasShown.current = false;
      setShow(false);
    }, rest);
    return () => window.clearTimeout(t);
  }, [active, delayMs, minVisibleMs]);
  return show;
}

/** Delayed shaped panel skeleton replacing "Loading…" text in client panels. */
export function PanelSkeleton({ variant = "table" }: { variant?: "table" | "stats" }) {
  const show = useDelayedFlag(true, 150);
  if (!show) return null;
  return (
    <div role="status" aria-label="Loading">
      {variant === "stats" ? (
        <div className="space-y-4">
          <SkeletonStats />
          <SkeletonTable rows={4} />
        </div>
      ) : (
        <SkeletonTable />
      )}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function Delayed({ children, delayMs = 150 }: { children: ReactNode; delayMs?: number }) {
  const show = useDelayedFlag(true, delayMs);
  return show ? <>{children}</> : null;
}
