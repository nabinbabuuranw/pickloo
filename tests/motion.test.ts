import { describe, expect, it } from "vitest";
import { MOTION, motionTransition, productViewTransitionName, staggerDelayS } from "@/lib/motion";

describe("PROMPT 4 motion constants", () => {
  it("hero rises 12px staggered 80ms", () => {
    expect(MOTION.heroRisePx).toBe(12);
    expect(MOTION.heroStaggerS).toBe(0.08);
  });

  it("card hover lift 2px, tap 0.985, button tap 0.97, image hover 1.03", () => {
    expect(MOTION.cardHoverLiftPx).toBe(2);
    expect(MOTION.cardTapScale).toBe(0.985);
    expect(MOTION.buttonTapScale).toBe(0.97);
    expect(MOTION.revealFromOpacity).toBe(0.6);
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
import { readFileSync } from "node:fs";
describe("site-wide motion scroll both ways", () => {
  it("viewport never re-hides seen content, durations/distances capped", () => {
    expect(VIEWPORT).toEqual({ once: true, amount: 0.05, margin: "0px 0px 15% 0px" });
    expect(Math.max(...Object.values(DUR))).toBeLessThanOrEqual(0.45);
    expect(Math.max(...Object.values(DIST))).toBeLessThanOrEqual(24);
    expect(STAGGER.max).toBeLessThanOrEqual(0.28);
    expect(DIST.soft).toBe(12);
  });
  it("scroll-linked: parallax clamp, progress, ritual, hover gate, no gating", () => {
    const read = (p: string) => readFileSync(p, "utf8");
    const par = read("src/components/scroll-parallax.tsx");
    expect(par).toContain("travel = 24");
    expect(par).toContain("scale = 1.14");
    expect(par).toContain("travel <= (scale - 1) * boxHeight");
    const prog = read("src/components/scroll-progress.tsx");
    expect(prog).toContain("h-[2px]");
    expect(prog).toContain("z-[45]");
    expect(prog).toContain("if (reduced) return null");
    const ritual = read("src/components/ritual-row.tsx");
    expect(ritual).toContain("[18, 12, 6]");
    const reveal = read("src/components/scroll-reveal.tsx");
    expect(reveal).toContain("MOTION.revealFromOpacity");
    expect(reveal).not.toContain("opacity: 0");
    const card = read("src/components/product-card.tsx");
    expect(card).toContain("canHover && !reduced");
    const page = read("src/app/page.tsx");
    expect(page.match(/ScrollParallax/g)?.length).toBeGreaterThanOrEqual(2);
    expect(page).toContain("RitualRow");
  });
});

describe("motion spec invariants (worth-adding pass)", () => {
  it("reveal never starts at zero opacity; viewport reveals once, early", async () => {
    const { VIEWPORT, DUR, EASE_OUT } = await import("@/lib/motion");
    expect(MOTION.revealFromOpacity).toBeGreaterThan(0.3);
    expect(MOTION.revealFromOpacity).toBeLessThan(1);
    expect(VIEWPORT.once).toBe(true);
    expect(VIEWPORT.amount).toBeLessThanOrEqual(0.1);
    // Legacy set differs deliberately; merging must be a conscious decision.
    expect(DUR.base).toBe(0.28);
    expect(MOTION.revealDurationS).toBe(0.36);
    expect(EASE_OUT).toHaveLength(4);
  });
  it("plane fly-to-cart: WAAPI transform only, cap 2, reduced/offscreen-safe, tap-through", () => {
    const src = readFileSync("src/components/motion/fly-to-cart.tsx", "utf8");
    expect(src).toContain("prefers-reduced-motion: reduce");
    expect(src).toContain("MAX_CONCURRENT = 2");
    expect(src).toContain("pointer-events:none");
    expect(src).toContain("translate3d");
    expect(src).toContain("PLANE_PATH");
    expect(src).not.toContain("useFlyToCart");
    const plane = readFileSync("src/components/motion/plane.tsx", "utf8");
    expect(plane).toContain("PLANE_PATH");
    const header = readFileSync("src/components/header.tsx", "utf8");
    expect(header).toContain('data-cart-target="header"');
    expect(header).toContain('"data-cart-target": "mobile"');
    expect(header.match(/data-cart-badge/g)?.length).toBe(2);
    expect(header).toContain('aria-live="polite"');
    const gallery = readFileSync("src/components/product-gallery.tsx", "utf8");
    expect(gallery).toContain("data-product-image");
    for (const f of ["product-detail-actions.tsx", "product-card.tsx", "quick-view.tsx"]) {
      expect(readFileSync(`src/components/${f}`, "utf8")).toContain("flyToCart(");
    }
  });
});
