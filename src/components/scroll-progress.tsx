"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";

/**
 * Thin progress line on the very top edge. One scaleX transform, no
 * layout, no listener of its own. Hidden under reduced motion.
 * z-[45] sits above the sticky z-40 header.
 */
export function ScrollProgress() {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 30,
    restDelta: 0.001,
  });

  if (reduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[45] h-[2px] origin-left bg-primary"
      style={{ scaleX }}
    />
  );
}
