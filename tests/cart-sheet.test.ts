import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const drawer = readFileSync("src/components/cart-drawer.tsx", "utf8");
const layout = readFileSync("src/app/layout.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");
describe("cart sheet", () => {
  it("page behind scales 0.92 and restores", () => {
    expect(css).toContain('html[data-cart-open="1"] [data-page-shell] { transform: scale(0.92); }');
    expect(drawer).toContain('dataset.cartOpen = "1"');
    expect(drawer).toContain("delete document.documentElement.dataset.cartOpen");
    expect((layout.match(/data-page-shell/g) ?? []).length).toBe(1);
  });
  it("reduced motion: no scale; sheet is rounded floating panel", () => {
    expect(css).toContain('html[data-cart-open="1"] [data-page-shell] { transform: none; }');
    expect(drawer).toContain("rounded-[1.75rem]");
    expect(drawer).toContain('aria-modal="true"');
  });
});
