"use client";

import { Children, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { MOTION, motionTransition } from "@/lib/motion";

/**
 * Hero heading/sub/buttons entrance: fade + rise 12px, staggered 80ms,
 * once on mount. Small client leaf — children are server-rendered JSX
 * passed through unchanged (no copy/layout change; each child gets a
 * plain block wrapper). Reduced motion: no offset, instant opacity.
 */
export function HeroIntro({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <>
      {Children.map(children, (child, i) => (
        <motion.div
          initial={reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: MOTION.heroRisePx }}
          animate={{ opacity: 1, y: 0 }}
          transition={motionTransition(MOTION.heroDurationS, reduced, i * MOTION.heroStaggerS)}
        >
          {child}
        </motion.div>
      ))}
    </>
  );
}
