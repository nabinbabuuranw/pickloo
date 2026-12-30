import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const heart = readFileSync("src/components/liquid-heart.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");
const card = readFileSync("src/components/product-card.tsx", "utf8");
describe("liquid wishlist heart", () => {
  it("fills bottom-up and drains", () => {
    expect(heart).toContain("data-liquid-level");
    expect(heart).toContain('filled ? "translateY(0)" : "translateY(21px)"');
    expect(css).toContain("[data-liquid-level] { transition: transform 450ms");
  });
  it("one soft bounce, reduced motion instant", () => {
    expect(css).toContain("@keyframes liquid-heart-bounce");
    expect(css).toContain(".liquid-heart-bounce { animation: none; }");
    expect(heart).toContain("if (!filled) return;");
  });
  it("aria-pressed and 44px target preserved on card", () => {
    expect(card).toContain("aria-pressed={wishlisted}");
    expect(card).toContain("w-11 h-11");
    expect(card).toContain("<LiquidHeart filled={wishlisted}");
  });
});
