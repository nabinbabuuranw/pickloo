"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/products";
import { purchaseState, type PurchaseState } from "@/lib/preorder";
import { MOTION } from "@/lib/motion";
import { useStore } from "./store-provider";

export type AddActionState = "idle" | "preorder" | "success" | "proceed" | "capped" | "out";

/**
 * Add-to-cart state for one product at one selected quantity.
 *  idle    -> Add to Cart
 *  success -> "Added" for MOTION.addSuccessHoldMs
 *  proceed -> the cart already holds this exact quantity, so the action is Checkout
 *  capped  -> the cart already holds all remaining stock and more is selected
 *  preorder-> counted stock is 0 but the owner enabled pre-orders:
 *             the button morphs to an enabled "Pre-order" (cap 10)
 *  out     -> counted stock is 0 and pre-orders are not enabled
 * Proceed is derived from cart state, so removing the line, changing the
 * quantity, or emptying the cart returns the button to Add to Cart by itself.
 * Activating tops the line up to the selected quantity (addToCart adds on
 * top of the current line), so raising the selector after adding and
 * tapping again adds only the extra units and lands back on Proceed.
 */
export function useAddToCartAction(
  product: Product,
  quantity: number,
  liveStock?: number | null,
  livePreorder?: {
    allowPreorder?: boolean;
    preorderDispatchDate?: string | null;
    lowStockThreshold?: number;
  },
) {
  const { addToCart, lines } = useStore();
  const [justAdded, setJustAdded] = useState(false);
  const [message, setMessage] = useState("");
  const timer = useRef<number | null>(null);

  const stock = liveStock ?? product.stock ?? null;
  const purchase: PurchaseState = purchaseState({
    stock,
    lowStockThreshold: livePreorder?.lowStockThreshold ?? product.lowStockThreshold,
    allowPreorder: livePreorder?.allowPreorder ?? product.allowPreorder,
    preorderDispatchDate:
      livePreorder?.preorderDispatchDate ?? product.preorderDispatchDate,
  });
  const outOfStock = purchase.kind === "out";
  const isPreorder = purchase.isPreorder;
  const maxQuantity = purchase.maxQuantity;
  const line = lines.find((l) => l.productId === product.id);
  const cartQuantity = line?.quantity ?? 0;
  const inCartAtThisQuantity = Boolean(line) && line!.quantity === quantity;

  const state: AddActionState = outOfStock
    ? "out"
    : justAdded
      ? "success"
      : cartQuantity >= maxQuantity && quantity > cartQuantity
        ? "capped"
        : inCartAtThisQuantity
          ? "proceed"
          : isPreorder
            ? "preorder"
            : "idle";

  // A quantity change or a different product resets the confirmation.
  useEffect(() => {
    setJustAdded(false);
  }, [quantity, product.id]);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const activate = useCallback((): "added" | "checkout" | "ignored" => {
    if (state === "out" || state === "capped" || state === "success") return "ignored";
    if (state === "proceed") return "checkout";
    const delta = Math.max(1, quantity - cartQuantity);
    const result = addToCart(product.id, delta, {
      openDrawer: false,
      preorder: isPreorder,
      preorderDispatchDate: purchase.dispatchDate,
      maxQuantity,
    });
    setMessage(result.message ?? "");
    if (!result.ok) return "ignored";
    setJustAdded(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setJustAdded(false), MOTION.addSuccessHoldMs);
    return "added";
  }, [state, addToCart, product.id, quantity, cartQuantity, isPreorder, purchase.dispatchDate, maxQuantity]);

  return {
    state, outOfStock, isPreorder, purchase,
    maxQuantity, cartQuantity, message, activate,
  };
}
