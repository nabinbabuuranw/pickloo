import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync("src/app/globals.css", "utf8");
const marquee = readFileSync("src/components/marquee.tsx", "utf8");
const autoRow = readFileSync("src/components/auto-row.tsx", "utf8");
const page = readFileSync("src/app/page.tsx", "utf8");
const layout = readFileSync("src/app/layout.tsx", "utf8");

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

  it("exactly two strips with fixed facts, no unverified delivery claim", () => {
    expect(page).toContain('"Cash on delivery"');
    expect(page).not.toContain('"Cash on delivery across Nepal"');
    expect((page.match(/<Marquee/g) ?? []).length).toBe(1);
    // layout has two render branches of the same footer strip
    expect((layout.match(/<Marquee/g) ?? []).length).toBe(2);
    expect(layout).toContain('direction="right"');
  });

  it("auto row: 4.5s step, 6s hold, desktop grid no-op, reduced no interval", () => {
    expect(autoRow).toContain("STEP_INTERVAL_MS = 4500");
    expect(autoRow).toContain("RESUME_AFTER_MS = 6000");
    expect(autoRow).toContain("el.scrollWidth <= el.clientWidth + 8");
    expect(autoRow).toContain("if (reduced || !onScreen) return");
    expect(page).toContain('<AutoRow label="The Pickloo Family"');
  });
});
