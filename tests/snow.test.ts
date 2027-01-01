import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  SNOW, kathmanduMonthDay, snowActive, snowCount, snowDpr, snowHidden, snowQuality,
} from "@/lib/snow";

const component = readFileSync("src/components/snow-layer.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");
const layout = readFileSync("src/app/layout.tsx", "utf8");

describe("snow season window", () => {
  it("runs 1 December to 6 January, Kathmandu time, every year", () => {
    expect(snowActive(Date.parse("2026-11-30T23:59:00+05:45"))).toBe(false);
    expect(snowActive(Date.parse("2026-12-01T00:00:00+05:45"))).toBe(true);
    expect(snowActive(Date.parse("2026-12-31T23:59:59+05:45"))).toBe(true);
    expect(snowActive(Date.parse("2027-01-06T23:59:59+05:45"))).toBe(true);
    expect(snowActive(Date.parse("2027-01-07T00:00:00+05:45"))).toBe(false);
    expect(snowActive(Date.parse("2027-06-15T12:00:00+05:45"))).toBe(false);
  });
  it("uses Kathmandu's date, not the server's", () => {
    expect(kathmanduMonthDay(Date.parse("2026-11-30T18:20:00Z"))).toEqual({ month: 12, day: 1 });
  });
});

describe("snow particle budget", () => {
  it("scales with the viewport and clamps at both ends", () => {
    expect(snowCount(390, 844, false)).toBe(46);
    expect(snowCount(320, 568, false)).toBe(SNOW.minCount);
    expect(snowCount(1440, 900, false)).toBe(SNOW.maxCount);
    expect(snowCount(2560, 1440, false)).toBe(SNOW.maxCount);
    expect(snowCount(390, 844, true)).toBeLessThanOrEqual(23);
    expect(snowCount(320, 568, true)).toBeGreaterThanOrEqual(10);
  });
  it("never exceeds 1.4M device pixels and never renders above 1.5x", () => {
    for (const [w, h, d] of [[390, 844, 3], [360, 640, 3], [768, 1024, 2], [1440, 900, 2], [2560, 1440, 2]]) {
      const dpr = snowDpr(d, w, h);
      expect(dpr).toBeGreaterThanOrEqual(1);
      expect(dpr).toBeLessThanOrEqual(SNOW.maxDpr);
      if (w * h <= SNOW.maxPixels) expect(w * h * dpr * dpr).toBeLessThanOrEqual(SNOW.maxPixels + 1);
      else expect(dpr).toBe(1);
    }
  });
  it("caps the frame rate well under the display's", () => {
    expect(SNOW.frameMs).toBe(33);
    expect(SNOW.lowFrameMs).toBeGreaterThan(SNOW.frameMs);
    expect(SNOW.drawStopMs).toBeGreaterThan(SNOW.drawBudgetMs);
  });
});

describe("snow stays off where it does not belong", () => {
  it("runs across the whole website", () => {
    for (const p of ["/admin", "/admin/orders", "/staff", "/account", "/checkout", "/login", "/register"])
      expect(snowHidden(p)).toBe(false);
  });
  it("shows on the shopping surfaces", () => {
    for (const p of ["/", "/shop", "/products/cute-little-pickloo-250g", "/categories", "/cart", "/about", "/faq"])
      expect(snowHidden(p)).toBe(false);
  });
  it("switches itself off for a device that asked for less", () => {
    expect(snowQuality({ saveData: true, hardwareConcurrency: 8, deviceMemory: 8 })).toBe("off");
    expect(snowQuality({ deviceMemory: 2 })).toBe("off");
    expect(snowQuality({ hardwareConcurrency: 2 })).toBe("off");
    expect(snowQuality({ deviceMemory: 4 })).toBe("low");
    expect(snowQuality({ hardwareConcurrency: 4 })).toBe("low");
    expect(snowQuality({ hardwareConcurrency: 8, deviceMemory: 8 })).toBe("normal");
    expect(snowQuality({})).toBe("normal");
  });
});

describe("snow layer wiring", () => {
  it("is mounted once, in the root layout, outside the transformed page shell", () => {
    expect(layout.match(/<SnowLayer \/>/g)?.length).toBe(1);
    expect(layout.indexOf("<SnowLayer")).toBeGreaterThan(layout.indexOf("data-page-shell"));
    expect(layout.indexOf("<SnowLayer")).toBeGreaterThan(layout.indexOf("<StoreProvider>"));
    expect(layout.indexOf("<SnowLayer")).toBeLessThan(layout.indexOf("</body>"));
  });
  const block = css.slice(css.indexOf("[data-snow-layer]"));
  it("is decoration: hidden from the a11y tree, inert to pointers", () => {
    expect(component).toContain('aria-hidden="true"');
    expect(component).toContain("data-snow-layer");
    expect(component).not.toContain("tabIndex");
    expect(component).not.toContain("onClick");
    expect(block).toContain("pointer-events: none");
    expect(block).not.toContain("user-select");
  });
  it("overlays content below nav/dialogs and never blocks taps", () => {
    expect(block).toContain("z-index: 35");
    expect(block).not.toContain("will-change");
    expect(block).not.toContain("filter:");
    expect(block).not.toContain("box-shadow");
  });
  it("turns off under reduced motion instead of slowing down", () => {
    expect(component).toContain('matchMedia("(prefers-reduced-motion: reduce)")');
    expect(component).toContain('motionQuery.addEventListener("change"');
    expect(block).toContain("@media (prefers-reduced-motion: reduce)");
    expect(block).toContain("display: none !important");
  });
  it("pauses rather than polls: visibility, resize, and a measured cost guard", () => {
    expect(component).toContain('document.addEventListener("visibilitychange"');
    expect(component).toContain("new ResizeObserver");
    expect(component).toContain("SNOW.probeFrames");
    expect(component).toContain("SNOW.drawStopMs");
    expect(component).toContain("cancelAnimationFrame");
    expect(component).not.toContain("setInterval");
    expect(component).not.toContain("shadowBlur");
  });
  it("prints clean", () => {
    expect(block).toContain("@media print");
  });
});

describe("telegram-style glyph snow", () => {
  it("mixes detailed glyphs with tiny dots, slow fall", () => {
    expect(SNOW.dotShare).toBeGreaterThan(0.3);
    expect(SNOW.dotShare).toBeLessThan(0.6);
    expect(SNOW.maxGlyphPx).toBeLessThanOrEqual(16);
    expect(SNOW.maxFallPx).toBeLessThanOrEqual(45);
    expect(component).toContain("drawGlyph");
    expect(component).toContain("arm < 6");
  });
});
