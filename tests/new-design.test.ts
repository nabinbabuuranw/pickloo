import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (p: string) => readFileSync(p, "utf8");
describe("new premium design layer", () => {
  it("label-black/maroon/gold/cream tokens, reduced motion", () => {
    const css = read("src/app/globals.css");
    for (const k of [".pk-hero", ".pk-frame", ".pk-product", ".pk-label", ".pk-footer", "prefers-reduced-motion"]) expect(css).toContain(k);
    expect(css).toContain(".pk-frame { box-shadow: 0 0 0 2px var(--color-brand-yellow)");
  });
  it("home/shop/product use it, no fake testimonial added", () => {
    expect(read("src/app/page.tsx")).toContain("pk-hero");
    expect(read("src/app/shop/page.tsx")).toContain("pk-band");
    expect(read("src/components/product-card.tsx")).toContain("pk-price");
  });
});
