"use client";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { EASE_OUT, MOTION } from "@/lib/motion";

/** Gentle page/section entrance: fade + 8px rise, once. */
export function PageEnter({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div className={className}
      initial={reduced ? false : { opacity: 0, y: MOTION.pageRisePx }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : MOTION.pageDurationS, ease: EASE_OUT }}>
      {children}
    </motion.div>
  );
}

/** Quantity number crossfade/pop on change (no bounce). */
export function QuantityValue({ value, className = "" }: { value: number; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.span key={value} className={`inline-block ${className}`} aria-live="polite"
      initial={reduced ? false : { opacity: 0.4, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: reduced ? 0 : MOTION.crossfadeDurationS, ease: EASE_OUT }}>
      {value}
    </motion.span>
  );
}
