import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const css = readFileSync("src/app/globals.css", "utf8");
const header = readFileSync("src/components/header.tsx", "utf8");
describe("floating navbar", () => {
  it("renders a floating pill with sliding maroon link pill", () => {
    expect(header).toContain("data-floating-nav");
    expect(header).toContain('layoutId="pk-top-pill"');
    expect(css).toContain(".pk-floating-nav");
    expect(css).toContain("border-radius: 999px");
    expect(css).toContain("var(--color-maroon)");
  });
  it("preserves search expand, progressive blur and bottom nav", () => {
    expect(header).toContain("pk-search-expand");
    expect(header).toContain("pk-progressive-blur");
    expect(header).toContain('aria-label="Primary"');
    expect(header).toContain("data-cart-target");
  });
  it("honours reduced motion/transparency", () => {
    expect(css).toContain("prefers-reduced-transparency: reduce");
    expect(header).toContain("useReducedMotion");
  });
});
