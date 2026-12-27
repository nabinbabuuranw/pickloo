import { describe, expect, it } from "vitest";
import { discountPercent, formatNpr, nprToPaisa } from "@/lib/money";

describe("nprToPaisa", () => {
  it("converts whole rupees to integer paisa", () => {
    expect(nprToPaisa(475)).toBe(47500);
    expect(nprToPaisa(0)).toBe(0);
    expect(nprToPaisa(1800)).toBe(180000);
  });
  it("rejects negative and non-finite amounts", () => {
    expect(() => nprToPaisa(-1)).toThrow();
    expect(() => nprToPaisa(Number.NaN)).toThrow();
  });
});

describe("formatNpr", () => {
  it("formats whole rupees without decimals", () => {
    expect(formatNpr(47500)).toBe("Rs. 475");
    expect(formatNpr(180000)).toBe("Rs. 1,800");
    expect(formatNpr(0)).toBe("Rs. 0");
  });
  it("formats paisa remainder with two decimals", () => {
    expect(formatNpr(47550)).toBe("Rs. 475.50");
    expect(formatNpr(101)).toBe("Rs. 1.01");
  });
  it("rejects non-integer paisa", () => {
    expect(() => formatNpr(10.5)).toThrow();
  });
});

describe("discountPercent", () => {
  it("matches the catalogue badges (-21/-21/-25)", () => {
    expect(discountPercent(47500, 60000)).toBe(21);
    expect(discountPercent(95000, 120000)).toBe(21);
    expect(discountPercent(180000, 240000)).toBe(25);
  });
  it("returns null when there is no discount", () => {
    expect(discountPercent(50000, 50000)).toBeNull();
    expect(discountPercent(60000, 50000)).toBeNull();
    expect(discountPercent(50000, 0)).toBeNull();
  });
});
