"use client";

import { Children, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { EASE, MOTION } from "@/lib/motion";

/**
 * Cinematic hero choreography: each block rises 44px out of a clip mask,
 * de-blurring and settling from scale .97, staggered 130ms. Ends at
 * opacity 1 / no transform / no filter. Reduced motion: final state.
 */
export function HeroIntro({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <>
      {Children.map(children, (child, i) => (
        <motion.div
          data-motion=""
          initial={reduced ? { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", clipPath: "inset(0% 0% -12% 0%)" }
            : { opacity: 0, y: MOTION.heroRisePx, scale: 0.97, filter: `blur(${MOTION.heroBlurPx}px)`, clipPath: "inset(0% 0% 92% 0%)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)", clipPath: "inset(0% 0% -12% 0%)" }}
          transition={reduced ? { duration: 0 } : { duration: MOTION.heroDurationS, ease: EASE.out, delay: 0.08 + i * MOTION.heroStaggerS }}
        >
          {child}
        </motion.div>
      ))}
    </>
  );
}
