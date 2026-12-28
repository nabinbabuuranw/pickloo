"use client";

import { useRef, type ReactNode } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

/**
 * Small scroll-linked parallax for one image inside a fixed box.
 *
 * The image must be oversized by `scale` or its edge shows. The safe
 * relationship is:  travel <= (scale - 1) * boxHeight
 * With scale 1.14 on a 384px box that allows 53px; we use 24px, which
 * keeps roughly 14px of margin on each side at both ends of the travel.
 *
 * Transform only, and `useScroll` is bound to this element's own ref, so
 * there is no global scroll listener and no per-frame layout read.
 * Content is never hidden: reduced motion renders a plain div.
 */
export function ScrollParallax({
  children,
  travel = 24,
  scale = 1.14,
  className = "",
}: {
  children: ReactNode;
  travel?: number;
  scale?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [travel / 2, -travel / 2]);

  if (reduced) return <div ref={ref} className={className}>{children}</div>;

  return (
    <div ref={ref} className={className}>
      <motion.div className="relative h-full w-full" style={{ y, scale }}>
        {children}
      </motion.div>
    </div>
  );
}
