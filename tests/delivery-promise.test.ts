import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DELIVERY_PROMISE_ZONES,
  PROMISE_BADGE,
  PROMISE_DAYS,
  PROMISE_EVERYWHERE,
  PROMISE_NOTE,
  PROMISE_SENTENCE,
  zoneForDistrict,
} from "@/lib/delivery-promise";
import { POLICIES, REFUND_WORKING_DAYS, RETURN_WINDOW_HOURS } from "@/lib/policies";

describe("delivery promise single source", () => {
  it("ships the honest version: Koshi + major cities only", () => {
    expect(PROMISE_EVERYWHERE).toBe(false);
    expect(PROMISE_BADGE).toBe(`Delivery within ${PROMISE_DAYS} days in Koshi & major cities`);
    expect(PROMISE_NOTE).toContain("confirmed by phone");
    expect(PROMISE_SENTENCE).toContain(`within ${PROMISE_DAYS} days`);
  });
  it("zones cover all 77 districts exactly once", () => {
    const all = DELIVERY_PROMISE_ZONES.flatMap((z) => z.districts);
    expect(all).toHaveLength(77);
    expect(new Set(all).size).toBe(77);
    expect(DELIVERY_PROMISE_ZONES.map((z) => z.districts.length)).toEqual([14, 7, 56]);
  });
  it("Achham confirmed by phone, Sunsari and Kathmandu promised", () => {
    expect(zoneForDistrict("Achham").days).toBeNull();
    expect(zoneForDistrict("Achham").cell).toContain("Karnali and Sudurpashchim");
    expect(zoneForDistrict("Sunsari").days).toBe(PROMISE_DAYS);
    expect(zoneForDistrict("Kathmandu").days).toBe(PROMISE_DAYS);
    expect(zoneForDistrict("").id).toBe("rest");
    expect(zoneForDistrict("Nowhere").id).toBe("rest");
  });
  it("policy pages state the same sentence and windows", () => {
    const shipping = POLICIES.shipping.sections.find((s) => s.heading === "Delivery time");
    expect(shipping?.body).toEqual([PROMISE_SENTENCE]);
    expect(RETURN_WINDOW_HOURS).toBe(48);
    expect(REFUND_WORKING_DAYS).toBe(5);
    const returns = POLICIES.returns.sections.map((s) => s.body.join(" ")).join(" ");
    expect(returns).toContain("48 hours");
    expect(returns).toContain("5 working days");
  });
  it("no hardcoded promise in components", () => {
    for (const f of [
      "src/components/delivery-promise.tsx",
      "src/components/product-detail-actions.tsx",
      "src/app/cart/page.tsx",
      "src/app/checkout/page.tsx",
      "src/app/delivery/page.tsx",
      "src/lib/policies.ts",
    ]) {
      expect(readFileSync(f, "utf8")).not.toMatch(/7 days|7-day/);
    }
  });
});
