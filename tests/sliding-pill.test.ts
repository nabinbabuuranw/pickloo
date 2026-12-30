import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pill = readFileSync("src/components/motion/sliding-pill.tsx", "utf8");
const tabs = readFileSync("src/components/product-tabs.tsx", "utf8");
const shop = readFileSync("src/components/shop-browser.tsx", "utf8");
const period = readFileSync("src/components/period-toggle.tsx", "utf8");

describe("sliding pill tabs", () => {
  it("one measured indicator, spring ~300ms, reduced-motion instant", () => {
    expect(pill).toContain("data-sliding-pill");
    expect(pill).toContain('type: "spring", duration: 0.3');
    expect(pill).toContain("useReducedMotion");
    expect(pill).toContain("duration: 0");
    expect(pill).toContain("initial={false}");
    // Measured positions incl. wrapped rows + resize safety.
    expect(pill).toContain("offsetLeft");
    expect(pill).toContain("offsetTop");
    expect(pill).toContain("ResizeObserver");
  });

  it("applied to product tabs, shop layout toggle and admin period toggle", () => {
    for (const src of [tabs, shop, period]) {
      expect(src).toContain("useSlidingPill");
      expect(src).toContain("setItemRef");
    }
    // No per-button active background left to fight the pill.
    expect(tabs).not.toContain("bg-charcoal text-white border-charcoal");
    expect(shop).not.toContain('layout === mode ? "bg-charcoal text-white"');
    expect(period).not.toContain("border-primary-dark bg-primary-dark text-white");
  });

  it("aria/keyboard semantics preserved", () => {
    expect(tabs).toContain('role="tablist"');
    expect(tabs).toContain("aria-selected={active === i}");
    expect(tabs).toContain("ArrowRight");
    expect(shop).toContain("aria-pressed={layout === mode}");
    expect(period).toContain("aria-pressed={value === p.id}");
  });
});
