import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync("src/app/globals.css", "utf8");
const marquee = readFileSync("src/components/marquee.tsx", "utf8");
const autoRow = readFileSync("src/components/auto-row.tsx", "utf8");
const page = readFileSync("src/app/page.tsx", "utf8");
const layout = readFileSync("src/app/layout.tsx", "utf8");
const shop = readFileSync("src/app/shop/page.tsx", "utf8");
const product = readFileSync("src/app/products/[slug]/page.tsx", "utf8");

describe("marquee + auto row", () => {
  it("loop travels exactly one copy width, linear, will-change only while playing", () => {
    expect(css).toContain("translateX(calc(-100% / var(--marquee-copies, 2)))");
    expect(css).toContain("animation: pickloo-marquee var(--marquee-duration, 30s) linear infinite");
    expect(css).toMatch(/\.marquee-track\[data-playing="true"\] \{[^}]*will-change: transform/);
    expect(css).not.toContain("translateX(-50%)");
    expect(css).toContain("padding-right: var(--marquee-gap, 2rem)");
  });

  it("marquee measures copy, pauses offscreen/hidden, reduced static readable", () => {
    expect(marquee).toContain("copyWidth / speed");
    expect(marquee).toContain("IntersectionObserver");
    expect(marquee).toContain("visibilitychange");
    expect(marquee).toContain("flex flex-wrap");
    expect(marquee).not.toContain("requestAnimationFrame");
  });

  it("footer strip removed; strips left on home/shop/product only", () => {
    expect(page).toContain('"Cash on delivery"');
    expect(page).not.toContain('"Cash on delivery across Nepal"');
    expect((page.match(/<Marquee/g) ?? []).length).toBe(1);
    expect(page).toContain("speed={54}");
    expect(page).toContain("text-base font-black");
    // Removed 2026-12-30: the strip that sat above the footer, in both branches.
    expect((layout.match(/<Marquee/g) ?? []).length).toBe(0);
    expect(layout).not.toContain("@/components/marquee");
    expect(layout).not.toContain("One flavour, three rituals");
    expect((shop.match(/<Marquee/g) ?? []).length).toBe(1);
    expect(shop).toContain('"Inaruwa-1, Sunsari"');
    expect((product.match(/<Marquee/g) ?? []).length).toBe(1);
    expect(product).toContain('"Made in Nepal"');
    expect(marquee).toContain('separator = "·"');
  });

  it("footer has no band above it and no clipped wordmark", () => {
    const footer = readFileSync("src/components/footer.tsx", "utf8");
    expect(footer).not.toContain("mt-20");
    expect(footer).not.toContain("-mb-[0.22em]");
    expect(footer).toContain("overflow-hidden px-4 select-none");
  });

  it("auto row: 4.5s step, 6s hold, desktop grid no-op, reduced no interval", () => {
    expect(autoRow).toContain("STEP_INTERVAL_MS = 4500");
    expect(autoRow).toContain("RESUME_AFTER_MS = 6000");
    expect(autoRow).toContain("el.scrollWidth <= el.clientWidth + 8");
    expect(autoRow).toContain("if (reduced || !onScreen) return");
    expect(page).toContain('<AutoRow label="The Pickloo Family"');
  });
});
