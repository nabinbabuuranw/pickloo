"use client";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { DIST, DUR, EASE, STAGGER, VIEWPORT } from "@/lib/motion";
export function ScrollReveal({ children, index = 0, distance = DIST.md, className = "" }: { children: ReactNode; index?: number; distance?: number; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return <motion.div data-motion="" className={className} initial={{ opacity: 0, y: distance }} whileInView={{ opacity: 1, y: 0 }} viewport={VIEWPORT} transition={{ duration: DUR.base, ease: EASE.out, delay: Math.min(index * STAGGER.step, STAGGER.max) }}>{children}</motion.div>;
}
export function ScrollStagger({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return <motion.div data-motion="" className={className} initial="hidden" whileInView="show" viewport={VIEWPORT} variants={{ hidden: {}, show: { transition: { staggerChildren: STAGGER.step } } }}>{children}</motion.div>;
}
export function ScrollStaggerItem({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return <motion.div data-motion="" className={className} variants={{ hidden: { opacity: 0, y: DIST.md }, show: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE.out } } }}>{children}</motion.div>;
}
