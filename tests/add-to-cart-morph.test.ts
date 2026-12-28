import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MOTION } from "@/lib/motion";

const read = (p: string) => readFileSync(p, "utf8");

describe("Add to Cart morphs into Proceed to Checkout", () => {
  it("success hold is 700ms", () => {
    expect(MOTION.addSuccessHoldMs).toBe(700);
  });

  it("hook derives proceed from cart, caps, and never opens the drawer", () => {
    const hook = read("src/components/use-add-to-cart-action.ts");
    expect(hook).toContain('"idle" | "preorder" | "success" | "proceed" | "capped" | "out"');
    expect(hook).toContain("line!.quantity === quantity");
    expect(hook).toContain("openDrawer: false");
    expect(hook).toContain("MOTION.addSuccessHoldMs");
    // Top-up delta so raising quantity after adding lands back on proceed.
    expect(hook).toContain("quantity - cartQuantity");
  });

  it("button is one element, all labels mounted, reduced-motion aware", () => {
    const btn = read("src/components/add-to-cart-button.tsx");
    expect(btn.match(/<button/g)).toHaveLength(1);
    expect(btn).toContain("useReducedMotion");
    expect(btn).toContain("Proceed to Checkout");
    expect(btn).toContain('aria-hidden={s !== state}');
  });

  it("product page, sticky bar and quick view use the morph; cards keep the drawer", () => {
    const detail = read("src/components/product-detail-actions.tsx");
    expect(detail.match(/<AddToCartButton/g)).toHaveLength(2);
    expect(detail).toContain("min-w-[13rem]");
    expect(detail).toContain("View cart");
    expect(detail).not.toContain("AddToCartLabel");
    const quick = read("src/components/quick-view.tsx");
    expect(quick).toContain("<AddToCartButton");
    expect(quick).toContain('onClose(); router.push("/checkout")');
    const card = read("src/components/product-card.tsx");
    expect(card).toContain("AddToCartLabel");
    expect(card).not.toContain("useAddToCartAction");
  });
});
