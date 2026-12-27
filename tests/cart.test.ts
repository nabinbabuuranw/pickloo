import { describe, expect, it } from "vitest";
import {
  addItem,
  cartItemCount,
  cartLines,
  cartSavingsPaisa,
  cartSubtotalPaisa,
  removeItem,
  setItemQuantity,
  type CartItem,
} from "@/lib/cart-logic";

const SMALL = "cute-little-pickloo-250g"; // Rs. 475 / was 600
const MEDIUM = "lovely-medium-pickloo-500g"; // Rs. 950 / was 1,200
const LARGE = "hot-large-pickloo-1000g"; // Rs. 1,800 / was 2,400

describe("cart operations", () => {
  it("adds new items and merges duplicates", () => {
    let items: CartItem[] = [];
    items = addItem(items, SMALL);
    items = addItem(items, SMALL, 2);
    items = addItem(items, MEDIUM);
    expect(items).toEqual([
      { productId: SMALL, quantity: 3 },
      { productId: MEDIUM, quantity: 1 },
    ]);
  });

  it("clamps quantity to 1..99", () => {
    expect(addItem([], SMALL, 500)[0].quantity).toBe(99);
    expect(addItem([], SMALL, 0)[0].quantity).toBe(1);
  });

  it("sets quantity and removes at zero", () => {
    const items = addItem([], SMALL, 2);
    expect(setItemQuantity(items, SMALL, 5)[0].quantity).toBe(5);
    expect(setItemQuantity(items, SMALL, 0)).toEqual([]);
    expect(removeItem(items, SMALL)).toEqual([]);
  });
});

describe("cart totals (integer paisa)", () => {
  it("computes subtotal, count and savings", () => {
    const items: CartItem[] = [
      { productId: SMALL, quantity: 2 }, // 2 x 475 = 950
      { productId: LARGE, quantity: 1 }, // 1,800
    ];
    expect(cartSubtotalPaisa(items)).toBe(275000);
    expect(cartItemCount(items)).toBe(3);
    // savings: 2 x (600-475) + (2400-1800) = 250 + 600 = 850
    expect(cartSavingsPaisa(items)).toBe(85000);
  });

  it("builds lines with line totals", () => {
    const lines = cartLines([{ productId: MEDIUM, quantity: 3 }]);
    expect(lines).toHaveLength(1);
    expect(lines[0].unitPricePaisa).toBe(95000);
    expect(lines[0].lineTotalPaisa).toBe(285000);
  });

  it("ignores stale product ids from old localStorage", () => {
    const items: CartItem[] = [
      { productId: "beast-very-large-pickloo-2000g", quantity: 5 },
      { productId: SMALL, quantity: 1 },
    ];
    expect(cartSubtotalPaisa(items)).toBe(47500);
    expect(cartItemCount(items)).toBe(1);
  });

  it("empty cart totals are zero", () => {
    expect(cartSubtotalPaisa([])).toBe(0);
    expect(cartItemCount([])).toBe(0);
    expect(cartSavingsPaisa([])).toBe(0);
  });
});
