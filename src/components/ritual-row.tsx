"use client";

import { useRef, type ReactNode } from "react";
import {
  motion, useReducedMotion, useScroll, useTransform,
  type MotionValue,
} from "motion/react";

const TRAVEL = [18, 12, 6];

/**
 * The three jars advance in sequence across the section's own scroll
 * range: the first travels furthest, the third least, so the row
 * resolves into a line instead of arriving as a block. Travel settles
 * to zero — at rest the section is identical to the static layout.
 * Transform only; nothing is ever hidden.
 */
export function RitualRow({ items }: { items: ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end center"],
  });

  return (
    <div ref={ref} className="relative mt-10 grid gap-10 sm:grid-cols-3 sm:gap-6">
      <span
        aria-hidden="true"
        className="absolute left-0 right-0 top-24 hidden border-t-2 border-dashed border-primary/30 sm:block"
      />
      {items.map((item, i) => (
        <RitualJar
          key={i}
          progress={scrollYProgress}
          travel={reduced ? 0 : TRAVEL[i] ?? 0}
        >
          {item}
        </RitualJar>
      ))}
    </div>
  );
}

function RitualJar({
  children, progress, travel,
}: {
  children: ReactNode;
  progress: MotionValue<number>;
  travel: number;
}) {
  const y = useTransform(progress, [0, 1], [travel, 0]);
  return <motion.div style={{ y }}>{children}</motion.div>;
}
