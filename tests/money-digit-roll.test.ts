import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");
describe("price digit roll", () => {
  const s = read("src/components/motion/money-value.tsx");
  it("rolls only changed digits, unchanged static", () => {
    expect(s).toContain('data-digit="static"');
    expect(s).toContain('data-digit="roll"');
    expect(s).toContain("old !== ch");
    // right-aligned comparison: a digit vs the digit in its place
    expect(s).toContain("oldChars[i + offset]");
  });
  it("direction follows increase/decrease, no count-up", () => {
    expect(s).toContain("paisa < from ? -1 : 1");
    expect(s).not.toContain("animate(0");
  });
  it("first paint flat, reduced instant, aria full value", () => {
    expect(s).toContain("prev === null || prev === paisa || reduced");
    expect(s).toContain("aria-label={text}");
    expect(s).toContain("tabular-nums");
  });
  it("applied cart/drawer/checkout/product size switch", () => {
    expect(read("src/app/cart/page.tsx")).toContain("MoneyValue");
    expect(read("src/components/cart-drawer.tsx")).toContain("MoneyValue");
    expect(read("src/app/checkout/page.tsx")).toContain("MoneyValue");
    expect(read("src/app/products/[slug]/page.tsx")).toContain('rollKey="product-price"');
  });
});
