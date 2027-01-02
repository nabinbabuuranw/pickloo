import { describe, expect, it } from "vitest";
import {
  EMPTY_CHECKOUT_DRAFT, isEmptyCheckoutDraft, parseCheckoutDraft,
  serializeCheckoutDraft, storagePersists,
} from "@/lib/checkout-draft";

describe("checkout draft TTL", () => {
  const draft = { ...EMPTY_CHECKOUT_DRAFT, fullName: "Nabin", district: "Sunsari" };
  it("round trip fresh", () => {
    const now = 1_800_000_000_000;
    expect(parseCheckoutDraft(serializeCheckoutDraft(draft, now), now).fullName).toBe("Nabin");
  });
  it("older than 7 days parses empty", () => {
    const now = 1_800_000_000_000;
    const raw = serializeCheckoutDraft(draft, now - 8 * 24 * 3600 * 1000);
    expect(isEmptyCheckoutDraft(parseCheckoutDraft(raw, now))).toBe(true);
  });
  it("corrupt/foreign safe; empty default", () => {
    expect(isEmptyCheckoutDraft(parseCheckoutDraft("{nope"))).toBe(true);
    expect(isEmptyCheckoutDraft(parseCheckoutDraft('{"province":"Nowhere","paymentMethod":"x"}'))).toBe(true);
    expect(isEmptyCheckoutDraft(EMPTY_CHECKOUT_DRAFT)).toBe(true);
  });
  it("storage probe", () => {
    expect(storagePersists({ setItem() {}, removeItem() {} })).toBe(true);
    expect(storagePersists({ setItem() { throw new Error("blocked"); }, removeItem() {} })).toBe(false);
  });
});
