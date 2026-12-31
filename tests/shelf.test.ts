import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const css = read("src/app/globals.css");
const shelfCss = css.slice(css.indexOf("A · The shelf"));

describe("A · The shelf rollout (owner pick 2026-12-31)", () => {
  it("preview route, its test and the UI_PREVIEW gate are gone (B/C with it)", () => {
    expect(existsSync("src/app/preview")).toBe(false);
    expect(existsSync("tests/ui-preview.test.ts")).toBe(false);
    expect(read("src/proxy.ts")).not.toContain("UI_PREVIEW");
    expect(read("src/proxy.ts")).not.toContain("/preview");
  });

  it("decision recorded honestly: A chosen, no reasoning invented", () => {
    const doc = read("docs/UI_DIRECTIONS.md");
    expect(doc).toContain("A · The shelf — chosen by the owner on 2026-12-31");
    expect(doc).toContain("Reasoning: none given");
  });

  it("shelf grid is 2 columns at phone width, 3 from 1024px, 4:3 photo", () => {
    expect(shelfCss).toContain(
      ".shelf-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));",
    );
    expect(shelfCss).toContain("@media (min-width: 1024px)");
    expect(shelfCss).toContain("repeat(3, minmax(0, 1fr))");
    expect(shelfCss).toContain(".shelf-media { aspect-ratio: 4 / 3; }");
    // No new weak muted shades in the shelf layer.
    expect(shelfCss).not.toMatch(/charcoal\/(55|60)/);
    expect(shelfCss).toContain("rgb(37 37 37 / 0.75)");
  });

  it("home, shop and related jars use the shelf grid; card has price+weight tag", () => {
    expect(read("src/app/page.tsx")).toContain("shelf-grid skeleton-crossfade");
    expect(read("src/components/shop-browser.tsx")).toContain('"shelf-grid mt-3 grid');
    expect(read("src/app/products/[slug]/page.tsx")).toContain("shelf-grid skeleton-crossfade");
    const card = read("src/components/product-card.tsx");
    expect(card).toContain("shelf-card pk-product");
    expect(card).toContain("shelf-tag mt-2");
    expect(card).toContain("{product.weightGrams}g · Chicken Pickle");
    expect(card).toContain("text-charcoal/75");
  });

  it("shop sticky bar carries the horizontal category rail, chips >=44px", () => {
    const shop = read("src/components/shop-browser.tsx");
    expect(shop).toContain("shelf-shopbar sticky top-[var(--header-h,68px)]");
    expect(shop).toContain('className="shelf-rail no-scrollbar"');
    expect(shop).toContain("setCategory(c.slug)");
    expect(shelfCss).toContain(".shelf-chip { min-height: 2.75rem;");
    expect(shelfCss).toContain("overflow-x: auto");
  });

  it("cart/checkout only carry shelf spacing hooks", () => {
    expect(read("src/app/cart/page.tsx")).toContain("shelf-line");
    expect(read("src/app/checkout/page.tsx")).toContain(
      '<form onSubmit={onSubmit} noValidate className="shelf-checkout grid gap-4 lg:grid-cols-3">',
    );
  });
});
