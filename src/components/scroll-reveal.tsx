"use client";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { EASE, MOTION, VIEWPORT } from "@/lib/motion";

/**
 * The reveal may only ever end at opacity 1. No exit variant anywhere:
 * an exit animation is what blanked on-screen sections. `once: true`
 * in VIEWPORT makes this hold on the way back up. Motion adds to
 * content, never gates it; reduced motion renders children unwrapped.
 */
const REVEALED = { opacity: 1, y: 0 } as const;

export function ScrollReveal({ children, index = 0, className = "", distance = MOTION.revealRisePx }: {
  children: ReactNode; index?: number; className?: string; distance?: number;
}) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div data-motion="" className={className}
      initial={{ opacity: MOTION.revealFromOpacity, y: distance }}
      whileInView={REVEALED} viewport={VIEWPORT}
      transition={{ duration: MOTION.revealDurationS, ease: EASE.out,
        delay: Math.min(index * MOTION.staggerStepS, MOTION.staggerMaxDelayS) }}>
      {children}
    </motion.div>
  );
}
export function ScrollStagger({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div data-motion="" className={className} initial="hidden" whileInView="show"
      viewport={VIEWPORT}
      variants={{ hidden: {}, show: { transition: { staggerChildren: MOTION.staggerStepS } } }}>
      {children}
    </motion.div>
  );
}
export function ScrollStaggerItem({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div data-motion="" className={className}
      variants={{ hidden: { opacity: MOTION.revealFromOpacity, y: MOTION.revealRisePx },
        show: { ...REVEALED, transition: { duration: MOTION.revealDurationS, ease: EASE.out } } }}>
      {children}
    </motion.div>
  );
}
