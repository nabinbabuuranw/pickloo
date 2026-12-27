import { describe, expect, it } from "vitest";
import {
  generateOrderId,
  ORDER_ID_RE,
  priceOrder,
} from "@/lib/server/pricing";
import {
  canTransitionOrder,
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
} from "@/lib/order-status";
import { rateLimit } from "@/lib/server/ratelimit";

describe("server pricing (authoritative, client prices never trusted)", () => {
  it("prices from the catalogue in paisa", () => {
    const priced = priceOrder([{ productId: "cute-little-pickloo-250g", quantity: 2 }]);
    expect(priced.subtotalPaisa).toBe(47500 * 2);
    expect(priced.totalPaisa).toBe(95000);
    expect(priced.deliveryPaisa).toBe(0); // confirmed by phone, never invented
    expect(priced.items[0].unitPricePaisa).toBe(47500);
  });

  const testCoupon = [{
    code: "TEST10", type: "percent" as const, value: 10,
    minSubtotalPaisa: 50000, startsAt: "2026-01-01", expiresAt: "2027-12-31",
  }];

  it("applies a DB coupon as 10% over the NPR 500 minimum", () => {
    const priced = priceOrder(
      [{ productId: "lovely-medium-pickloo-500g", quantity: 1 }],
      "test10",
      new Date("2027-01-15"),
      undefined,
      testCoupon,
    );
    expect(priced.discountPaisa).toBe(9500);
    expect(priced.couponCode).toBe("TEST10");
    expect(priced.totalPaisa).toBe(95000 - 9500);
  });

  it("rejects coupon below minimum and unknown coupons", () => {
    const below = priceOrder(
      [{ productId: "cute-little-pickloo-250g", quantity: 1 }],
      "TEST10",
      new Date("2027-01-15"),
      undefined,
      testCoupon,
    );
    expect(below.discountPaisa).toBe(0);
    expect(below.couponError).toMatch(/minimum/);
    const unknown = priceOrder(
      [{ productId: "hot-large-pickloo-1000g", quantity: 1 }],
      "NOPE",
    );
    expect(unknown.couponError).toMatch(/not found/);
  });

  it("uses DB catalogue prices when provided", () => {
    const priced = priceOrder(
      [{ productId: "cute-little-pickloo-250g", quantity: 1 }],
      "",
      new Date(),
      [{ slug: "cute-little-pickloo-250g", name: "Cute Little Pickloo", weightGrams: 250, pricePaisa: 50000 }],
    );
    expect(priced.totalPaisa).toBe(50000);
  });

  it("throws on unknown product and empty order", () => {
    expect(() => priceOrder([{ productId: "nope", quantity: 1 }])).toThrow(/Unknown product/);
    expect(() => priceOrder([])).toThrow(/no items/);
  });

  it("clamps quantity to 1..99", () => {
    const priced = priceOrder([{ productId: "cute-little-pickloo-250g", quantity: 500 }]);
    expect(priced.items[0].quantity).toBe(99);
  });
});

describe("order id", () => {
  it("matches PKL-XXXXXX", () => {
    for (let i = 0; i < 50; i++) expect(generateOrderId()).toMatch(ORDER_ID_RE);
  });
});

describe("order status transitions (11 statuses, enforced)", () => {
  it("has exactly 11 statuses", () => {
    expect(ORDER_STATUSES).toHaveLength(11);
  });
  it("allows the fulfilment chain, blocks skips and terminal exits", () => {
    expect(canTransitionOrder("pending", "confirmed")).toBe(true);
    expect(canTransitionOrder("pending", "delivered")).toBe(false);
    expect(canTransitionOrder("shipped", "cancelled")).toBe(false);
    expect(canTransitionOrder("delivered", "return_requested")).toBe(true);
    expect(canTransitionOrder("cancelled", "pending")).toBe(false);
    expect(canTransitionOrder("refunded", "pending")).toBe(false);
    for (const status of ORDER_STATUSES)
      expect(ORDER_TRANSITIONS[status]).toBeDefined();
  });
});

describe("rate limiter", () => {
  it("blocks after the limit within the window", () => {
    const key = `test-${Date.now()}-${Math.random()}`;
    expect(rateLimit(key, 2, 60000).ok).toBe(true);
    expect(rateLimit(key, 2, 60000).ok).toBe(true);
    expect(rateLimit(key, 2, 60000).ok).toBe(false);
  });
});
