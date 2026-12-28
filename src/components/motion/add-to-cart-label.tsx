"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MOTION, motionTransition } from "@/lib/motion";

/**
 * Add-to-cart button label crossfade (150ms): "Add to Cart" <-> the
 * existing "Added ✓" check label. Copy is passed in unchanged.
 * mode="wait" keeps one label in flow at a time (no width doubling);
 * reduced motion swaps instantly.
 */
export function AddToCartLabel({
  added,
  outOfStock,
  preorder = false,
  addedLabel = "Added ✓",
}: {
  added: boolean;
  outOfStock: boolean;
  /** Out of stock but pre-order enabled: enabled "Pre-order" label. */
  preorder?: boolean;
  addedLabel?: string;
}) {
  const reduced = useReducedMotion();
  const label = outOfStock ? "Out of Stock"
    : added ? addedLabel
    : preorder ? "Pre-order"
    : "Add to Cart";
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={label}
        className="inline-block"
        initial={{ opacity: reduced ? 1 : 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: reduced ? 1 : 0 }}
        transition={motionTransition(MOTION.crossfadeDurationS, reduced)}
      >
        {label}
      </motion.span>
    </AnimatePresence>
  );
}
