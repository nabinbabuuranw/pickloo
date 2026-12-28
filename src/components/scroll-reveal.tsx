"use client";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { DIST, DUR, EASE, STAGGER, VIEWPORT } from "@/lib/motion";

/**
 * The reveal may only ever end at opacity 1. No exit variant anywhere:
 * an exit animation is what blanked on-screen sections. `once: true`
 * in VIEWPORT makes this hold on the way back up.
 */
const REVEALED = { opacity: 1, y: 0 } as const;

export function ScrollReveal({ children, index = 0, distance = DIST.md, className = "" }: { children: ReactNode; index?: number; distance?: number; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return <motion.div data-motion="" className={className} initial={{ opacity: 0, y: distance }} whileInView={REVEALED} viewport={VIEWPORT} transition={{ duration: DUR.base, ease: EASE.out, delay: Math.min(index * STAGGER.step, STAGGER.max) }}>{children}</motion.div>;
}
export function ScrollStagger({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return <motion.div data-motion="" className={className} initial="hidden" whileInView="show" viewport={VIEWPORT} variants={{ hidden: {}, show: { transition: { staggerChildren: STAGGER.step } } }}>{children}</motion.div>;
}
export function ScrollStaggerItem({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return <motion.div data-motion="" className={className} variants={{ hidden: { opacity: 0, y: DIST.md }, show: { ...REVEALED, transition: { duration: DUR.base, ease: EASE.out } } }}>{children}</motion.div>;
}
