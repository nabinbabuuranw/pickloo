"use client";

import { motion, useReducedMotion } from "motion/react";
import { motionTransition } from "@/lib/motion";
import type { AddActionState } from "./use-add-to-cart-action";

const BASE =
  "press relative inline-flex items-center justify-center overflow-hidden rounded-full font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark";

const TONE: Record<AddActionState, string> = {
  idle: "bg-primary-dark text-white hover:bg-primary-darker",
  preorder: "bg-secondary-dark text-white hover:bg-charcoal",
  success: "bg-secondary-dark text-white",
  proceed: "bg-charcoal-deep text-white hover:bg-charcoal",
  capped: "bg-primary-dark/50 text-white cursor-not-allowed",
  out: "bg-primary-dark/50 text-white cursor-not-allowed",
};

const STATES: AddActionState[] = ["idle", "preorder", "success", "proceed", "capped", "out"];

/**
 * One button element for every add-to-cart state. All labels stay mounted,
 * absolutely positioned, so the swap is a crossfade + 6px rise with no
 * layout shift and focus never leaves the button. Reduced motion swaps
 * instantly. Success is not colour-only: checkmark + the word "Added".
 */
export function AddToCartButton({
  state,
  onActivate,
  cappedLabel,
  compact = false,
  className = "",
  height = "h-12",
}: {
  state: AddActionState;
  onActivate: () => void;
  cappedLabel: string;
  compact?: boolean;
  className?: string;
  height?: string;
}) {
  const reduced = useReducedMotion();
  const disabled = state === "capped" || state === "out";
  const ariaLabel =
    state === "proceed" ? "Proceed to checkout"
    : state === "success" ? "Added to cart"
    : state === "out" ? "Out of stock"
    : state === "capped" ? cappedLabel
    : state === "preorder" ? "Pre-order"
    : "Add to cart";

  const label = (s: AddActionState) =>
    s === "proceed" ? (compact ? "Checkout" : "Proceed to Checkout")
    : s === "success" ? "Added"
    : s === "out" ? "Out of Stock"
    : s === "capped" ? cappedLabel
    : s === "preorder" ? "Pre-order"
    : "Add to Cart";

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onActivate}
      className={`${BASE} ${TONE[state]} ${height} ${className}`}
    >
      <span className="relative flex h-full w-full items-center justify-center">
        {STATES.map((s) => (
          <motion.span
            key={s}
            aria-hidden={s !== state}
            className="absolute inset-0 flex items-center justify-center gap-1.5 whitespace-nowrap px-6"
            initial={false}
            animate={{
              opacity: s === state ? 1 : 0,
              y: s === state || reduced ? 0 : 6,
            }}
            transition={motionTransition(0.18, reduced)}
          >
            {s === "success" && (
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none"
                stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="m4 10.5 4 4 8-8" />
              </svg>
            )}
            {label(s)}
          </motion.span>
        ))}
      </span>
    </button>
  );
}
