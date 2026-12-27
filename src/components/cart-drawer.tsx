"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatNpr } from "@/lib/money";
import { MOTION, motionTransition } from "@/lib/motion";
import { useStore } from "./store-provider";
import { CartIcon } from "./cart-icon";

/**
 * Minimal cart drawer (PROMPT 4): there was no drawer before — cart was
 * the /cart page + mobile bottom nav. This reuses the same cart data
 * and existing labels ("Your Cart", "Subtotal", "Cart",
 * "Proceed to Checkout"), slides in from the right in 240ms on
 * add-to-cart, and links to /cart + /checkout. Buy Now suppresses it
 * (it navigates straight to checkout). Reduced motion: no slide.
 */
export function CartDrawer() {
  const { cartDrawerOpen, closeCartDrawer, lines, subtotalPaisa } = useStore();
  const reduced = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!cartDrawerOpen) return;
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeCartDrawer();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [cartDrawerOpen, closeCartDrawer]);

  return (
    <AnimatePresence>
      {cartDrawerOpen && (
        <motion.div
          className="fixed inset-0 z-[60] bg-charcoal-deep/60"
          initial={{ opacity: reduced ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: reduced ? 1 : 0 }}
          transition={motionTransition(MOTION.drawerDurationS, reduced)}
          onClick={closeCartDrawer}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Your Cart"
            className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-white p-5 shadow-dialog"
            initial={{ x: reduced ? 0 : "100%" }}
            animate={{ x: 0 }}
            exit={{ x: reduced ? 0 : "100%" }}
            transition={motionTransition(MOTION.drawerDurationS, reduced)}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-charcoal"><CartIcon />Your Cart</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={closeCartDrawer}
                aria-label="Close cart"
                className="h-9 w-9 rounded-full border border-charcoal/15 hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>
            <ul className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {lines.map((line) => (
                <li key={line.productId} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold text-charcoal">{line.name}</span>
                    <span className="block text-xs text-charcoal/60">
                      {line.weightGrams}g · {line.quantity} × {formatNpr(line.unitPricePaisa)}
                    </span>
                  </span>
                  <span className="shrink-0 font-extrabold text-charcoal">
                    {formatNpr(line.lineTotalPaisa)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-between border-t border-line pt-3 text-sm">
              <span className="text-charcoal/65">Subtotal</span>
              <span className="font-semibold">{formatNpr(subtotalPaisa)}</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link
                href="/cart"
                onClick={closeCartDrawer}
                className="flex h-11 items-center justify-center rounded-full border border-primary-dark text-sm font-semibold text-primary-dark hover:bg-primary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
              >
                Cart
              </Link>
              <Link
                href="/checkout"
                onClick={closeCartDrawer}
                className="flex h-11 items-center justify-center rounded-full bg-primary-dark text-sm font-semibold text-white hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
              >
                Proceed to Checkout
              </Link>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
