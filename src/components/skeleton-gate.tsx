"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Holds a route skeleton invisible for 150ms and reserves its box while it
 * waits, so a fast render shows nothing and the layout never jumps when the
 * skeleton fades in. The fade is opacity only; globals.css already
 * collapses it under reduced motion.
 */
export function SkeletonGate({ delayMs = 150, children }: { delayMs?: number; children: ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setShow(true), delayMs);
    return () => window.clearTimeout(id);
  }, [delayMs]);
  return (
    <div aria-hidden={!show} style={{ opacity: show ? 1 : 0, transition: "opacity 200ms ease-out" }}>
      {children}
    </div>
  );
}
