import { describe, expect, it } from "vitest";
import { MOTION, motionTransition, productViewTransitionName, staggerDelayS } from "@/lib/motion";

describe("PROMPT 4 motion constants", () => {
  it("hero rises 12px staggered 80ms", () => {
    expect(MOTION.heroRisePx).toBe(12);
    expect(MOTION.heroStaggerS).toBe(0.08);
  });

  it("card hover lift 2px, tap 0.98, image hover 1.03", () => {
    expect(MOTION.cardHoverLiftPx).toBe(2);
    expect(MOTION.cardTapScale).toBe(0.98);
    expect(MOTION.cardImageHoverScale).toBe(1.03);
  });

  it("badge pops 1 -> 1.2 -> 1, drawer 240ms, crossfade 150ms", () => {
    expect([...MOTION.badgePopKeyframes]).toEqual([1, 1.2, 1]);
    expect(MOTION.drawerDurationS).toBe(0.24);
    expect(MOTION.crossfadeDurationS).toBe(0.15);
  });

  it("image fade starts at 0.98, bottom nav active scale 1.1 / 150ms", () => {
    expect(MOTION.imageFadeFromOpacity).toBe(0.98);
    expect(MOTION.bottomNavActiveScale).toBe(1.1);
    expect(MOTION.bottomNavDurationS).toBe(0.15);
  });

  it("all entrance durations are within 120-300ms", () => {
    for (const d of [
      MOTION.heroDurationS,
      MOTION.badgePopDurationS,
      MOTION.drawerDurationS,
      MOTION.crossfadeDurationS,
      MOTION.imageFadeDurationS,
      MOTION.bottomNavDurationS,
    ]) {
      expect(d).toBeGreaterThanOrEqual(0.12);
      expect(d).toBeLessThanOrEqual(0.3);
    }
  });
});

describe("motionTransition reduced motion", () => {
  it("collapses duration and delay when reduced", () => {
    expect(motionTransition(0.3, true, 0.16)).toMatchObject({ duration: 0, delay: 0 });
  });

  it("keeps duration/delay otherwise (null = not yet known)", () => {
    expect(motionTransition(0.3, false, 0.16)).toMatchObject({ duration: 0.3, delay: 0.16 });
    expect(motionTransition(0.15, null)).toMatchObject({ duration: 0.15, delay: 0 });
  });
});

describe("productViewTransitionName", () => {
  it("is unique per slug and a valid custom-ident", () => {
    const a = productViewTransitionName("cute-little-pickloo-250g");
    const b = productViewTransitionName("lovely-medium-pickloo-500g");
    expect(a).toBe("product-image-cute-little-pickloo-250g");
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[a-z][a-z0-9-]*$/);
  });

  it("sanitizes unsafe characters", () => {
    expect(productViewTransitionName("Hot Large! 1000g")).toBe("product-image-hot-large-1000g");
    expect(productViewTransitionName("!!!")).toBe("product-image-item");
  });
});

describe("professional motion upgrade", () => {
  it("stagger capped, page/reveal durations premium-short", () => {
    expect(staggerDelayS(0)).toBe(0);
    expect(staggerDelayS(2)).toBeCloseTo(0.12);
    expect(staggerDelayS(99)).toBe(MOTION.staggerMaxDelayS);
    expect(MOTION.pageDurationS).toBeLessThanOrEqual(0.3);
    expect(MOTION.revealDurationS).toBeLessThanOrEqual(0.4);
  });
});
import { DIST, DUR, STAGGER, VIEWPORT } from "@/lib/motion";
describe("site-wide motion scroll both ways", () => {
  it("viewport never re-hides seen content, durations/distances capped", () => {
    expect(VIEWPORT).toEqual({ once: true, amount: 0.05, margin: "0px 0px 15% 0px" });
    expect(Math.max(...Object.values(DUR))).toBeLessThanOrEqual(0.45);
    expect(Math.max(...Object.values(DIST))).toBeLessThanOrEqual(24);
    expect(STAGGER.max).toBeLessThanOrEqual(0.28);
  });
});
