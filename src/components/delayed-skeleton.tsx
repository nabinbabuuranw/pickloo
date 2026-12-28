"use client";

import { useEffect, useState, type ReactNode } from "react";
import { SkeletonStats, SkeletonTable } from "./skeleton";

/**
 * True only after `delayMs` of continuous activity: fast loads never
 * flash a skeleton, and there is no minimum display duration — the
 * moment loading ends, the skeleton goes.
 */
export function useDelayedFlag(active: boolean, delayMs = 150): boolean {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!active) {
      setShow(false);
      return;
    }
    const t = window.setTimeout(() => setShow(true), delayMs);
    return () => window.clearTimeout(t);
  }, [active, delayMs]);
  return active && show;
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
