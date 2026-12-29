import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("/shop missing motion (2026-12-29)", () => {
  it("header responds to scroll and publishes --header-h", () => {
    const s = readFileSync("src/components/header.tsx", "utf8");
    expect(s).toContain('data-scrolled={scrolled ? "true" : undefined}');
    expect(s).toContain('"--header-h"');
    expect(s).toContain("window.scrollY > 8");
  });
  it("scroll flag is passive + rAF coalesced", () => {
    const s = readFileSync("src/components/use-scroll-flag.ts", "utf8");
    expect(s).toContain('{ passive: true }');
    expect(s).toContain("requestAnimationFrame");
  });
  it("mobile filter bar sticks under header; panel/empty rise", () => {
    const s = readFileSync("src/components/shop-browser.tsx", "utf8");
    expect(s).toContain("sticky top-[var(--header-h,68px)] z-30");
    expect(s).toContain('filtersOpen ? "grid motion-fade-rise" : "hidden"');
    expect(s).toContain('className="mt-4 motion-fade-rise"');
  });
  it("card focus-within ring, colour only", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toContain(".cine-card:focus-within");
    expect(css).toContain("0 0 0 3px rgb(194 46 22 / 0.25)");
  });
});
