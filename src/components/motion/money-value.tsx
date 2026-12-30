"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { EASE_OUT, MOTION } from "@/lib/motion";
import { formatNpr } from "@/lib/money";
/** Rupee amount answers when it changes; first paint flat so price never fades on load. */
export function MoneyValue({ paisa, className = "" }: { paisa: number; className?: string }) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <motion.span key={paisa} className={`inline-block ${className}`} initial={mounted && !reduced ? { opacity: 0.4, scale: 0.92 } : false} animate={{ opacity: 1, scale: 1 }} transition={{ duration: reduced ? 0 : MOTION.crossfadeDurationS, ease: EASE_OUT }}>{formatNpr(paisa)}</motion.span>;
}
