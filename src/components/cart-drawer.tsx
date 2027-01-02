"use client";

import { FadeImage } from "./motion/fade-image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatNpr } from "@/lib/money";
import { MOTION, motionTransition } from "@/lib/motion";
import { LAYERS } from "@/lib/layers";
import { maxQuantityForStock } from "@/lib/stock";
import { cartPreorderSummary, formatPreorderDate, PREORDER_MAX_QUANTITY } from "@/lib/preorder";
import { useStore } from "./store-provider";
import { CartIcon } from "./cart-icon";
import { QuantityValue } from "./motion/page-enter";
import { MoneyValue } from "./motion/money-value";

/** Mobile cart drawer: header / scrollable list / summary footer. */
export function CartDrawer() {
  const {
    cartDrawerOpen, closeCartDrawer, lines, unavailableLines, subtotalPaisa, itemCount,
    updateQuantity, removeFromCart, stockById,
  } = useStore();
  const reduced = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!cartDrawerOpen) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    // Page behind scales to 0.92 around the viewport centre (globals.css);
    // the drawer's own overlay dims it. Restored in cleanup below.
    document.documentElement.style.setProperty(
      "--cart-origin-y", `${window.scrollY + window.innerHeight / 2}px`,
    );
    document.documentElement.dataset.cartOpen = "1";
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeCartDrawer();
      if (e.key === "Tab" && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      delete document.documentElement.dataset.cartOpen;
      document.body.style.overflow = prevOverflow;
      returnFocusRef.current?.focus?.();
    };
  }, [cartDrawerOpen, closeCartDrawer]);

  return (
    <AnimatePresence>
      {cartDrawerOpen && (
        <motion.div
          className="fixed inset-0 bg-charcoal-deep/60"
          style={{ zIndex: LAYERS.cartDrawer }}
          initial={{ opacity: reduced ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: reduced ? 1 : 0 }}
          transition={motionTransition(MOTION.drawerDurationS, reduced)}
          onClick={closeCartDrawer}
        >
          <motion.aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Your Cart"
            className="absolute bottom-3 right-3 top-3 flex w-[min(92vw,24rem)] flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-dialog"
            initial={{ x: reduced ? 0 : "100%" }}
            animate={{ x: 0 }}
            exit={{ x: reduced ? 0 : "100%" }}
            transition={motionTransition(MOTION.drawerDurationS, reduced)}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line p-5 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-charcoal">
                <CartIcon />Your Cart{itemCount > 0 ? ` · ${itemCount} jar${itemCount === 1 ? "" : "s"}` : ""}
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={closeCartDrawer}
                aria-label="Close cart"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-charcoal/15 hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            {lines.length === 0 && unavailableLines.length === 0 ? (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                <CartIcon className="h-14 w-14 text-charcoal/40" />
                <p className="font-bold text-charcoal">Your cart is empty</p>
                <p className="text-sm text-charcoal/65">Add a jar of Pickloo chicken pickle to get started.</p>
                <Link href="/shop" onClick={closeCartDrawer}
                  className="mt-2 flex h-11 items-center rounded-full bg-primary-dark px-6 text-sm font-semibold text-white hover:bg-primary-darker">
                  Browse Products
                </Link>
              </div>
            ) : (
              <>
                {unavailableLines.length > 0 && (
                  <div className="mx-5 mt-4 rounded-2xl border border-warning-border bg-warning-soft p-4 text-sm text-warning" role="alert">
                    <p className="font-bold">No longer available — not in total</p>
                    {unavailableLines.map((line) => (
                      <p key={line.productId} className="mt-1 flex items-center justify-between gap-2">
                        <span>{line.name} × {line.quantity}</span>
                        <button type="button" onClick={() => removeFromCart(line.productId)} className="min-h-11 font-semibold underline">Remove</button>
                      </p>
                    ))}
                  </div>
                )}
                <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto px-5">
                  {lines.map((line) => {
                    // Name/price/image come from the store provider's
                    // catalogue via the line itself (live DB entry,
                    // static fallback before it loads) — a DB-only or
                    // reimaged jar must not fall back to code data here.
                    const stock = stockById[line.productId];
                    const max = line.isPreorder
                      ? PREORDER_MAX_QUANTITY
                      : maxQuantityForStock(stock);
                    const over = line.quantity > max;
                    return (
                      <li key={line.productId} className="flex gap-3 py-4">
                        <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-white">
                          {line.image && (
                            <FadeImage src={line.image} alt="" fill sizes="80px" className="object-contain" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-charcoal">{line.name}
                            {line.isPreorder && (
                              <span className="ml-2 rounded-full bg-secondary-dark px-2 py-0.5 text-[11px] font-bold text-white">Pre-order</span>
                            )}
                          </p>
                          {line.isPreorder && (
                            <p className="text-xs font-semibold text-secondary-dark">
                              {formatPreorderDate(line.preorderDispatchDate)
                                ? `Dispatch by ${formatPreorderDate(line.preorderDispatchDate)} · `
                                : ""}Cash on Delivery only
                            </p>
                          )}
                          <p className="text-xs text-charcoal/65">
                            {line.weightGrams} gm · {formatNpr(line.unitPricePaisa)} per jar
                          </p>
                          {stock != null && stock > 0 && stock <= 10 && (
                            <motion.p key={stock} initial={reduced ? false : { opacity: 0.5 }} animate={{ opacity: 1 }} transition={motionTransition(MOTION.crossfadeDurationS, reduced)} className="mt-0.5 text-xs font-bold text-warning">Only {stock} jars left</motion.p>
                          )}
                          {over && (
                            <p role="alert" className="mt-0.5 text-xs font-bold text-primary-dark">
                              Over limit — max {max} jars. Reduce quantity; nothing was changed for you.
                            </p>
                          )}
                          <div className="mt-2 flex items-center gap-2">
                            <div className="flex items-center rounded-full border border-charcoal/20" aria-label={`Quantity for ${line.name}`}>
                              <button type="button" aria-label={`Decrease quantity of ${line.name}`}
                                className="grid h-11 w-11 place-items-center rounded-l-full hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
                                onClick={() => updateQuantity(line.productId, line.quantity - 1)}>−</button>
                              <QuantityValue value={line.quantity} className="w-8 text-center text-sm font-semibold" />
                              <button type="button" aria-label={`Increase quantity of ${line.name}`}
                                disabled={line.quantity >= max}
                                className="grid h-11 w-11 place-items-center rounded-r-full hover:bg-warm disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-primary-dark"
                                onClick={() => updateQuantity(line.productId, line.quantity + 1)}>+</button>
                            </div>
                            <button type="button" onClick={() => removeFromCart(line.productId)}
                              className="flex h-11 items-center px-2 text-sm font-medium text-primary-dark hover:underline">
                              Remove
                            </button>
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-extrabold text-charcoal">
                          <MoneyValue paisa={line.lineTotalPaisa} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <div className="shrink-0 border-t border-line p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                  {cartPreorderSummary(lines).copy && (
                    <p role="status" className="mb-3 rounded-xl bg-secondary-soft p-3 text-xs font-semibold text-secondary-dark">
                      {cartPreorderSummary(lines).copy}
                    </p>
                  )}
                  <dl className="space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-charcoal/65">Jars</dt>
                      <dd className="font-semibold"><MoneyValue paisa={subtotalPaisa} /></dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-charcoal/65">Delivery</dt>
                      <dd className="font-medium">Calculated at checkout</dd>
                    </div>
                    <div className="flex justify-between border-t border-line pt-2 text-base">
                      <dt className="font-bold">Total</dt>
                      <dd className="font-extrabold text-primary-dark"><MoneyValue paisa={subtotalPaisa} /></dd>
                    </div>
                  </dl>
                  <Link href="/checkout" onClick={closeCartDrawer}
                    className="press mt-4 flex h-12 items-center justify-center rounded-full bg-primary-dark text-sm font-semibold text-white hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark">
                    Proceed to Checkout
                  </Link>
                  <Link href="/cart" onClick={closeCartDrawer}
                    className="mt-2 flex h-11 items-center justify-center text-sm font-semibold text-primary-dark hover:underline">
                    View full cart
                  </Link>
                </div>
              </>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
