import { describe, expect, it } from "vitest";
import { MOTION, motionTransition, productViewTransitionName, staggerDelayS } from "@/lib/motion";

describe("PROMPT 4 motion constants", () => {
  it("hero rises 44px staggered 130ms cinematic", () => {
    expect(MOTION.heroRisePx).toBe(44);
    expect(MOTION.heroStaggerS).toBe(0.13);
  });

  it("card hover lift 8px, tap 0.985, button tap 0.97, image hover 1.07", () => {
    expect(MOTION.cardHoverLiftPx).toBe(8);
    expect(MOTION.cardTapScale).toBe(0.985);
    expect(MOTION.buttonTapScale).toBe(0.97);
    expect(MOTION.revealFromOpacity).toBe(0.35);
    expect(MOTION.cardImageHoverScale).toBe(1.07);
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

  it("micro durations 120-300ms, hero cinematic 0.9s", () => {
    for (const d of [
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
    expect(staggerDelayS(2)).toBeCloseTo(0.2);
    expect(staggerDelayS(99)).toBe(MOTION.staggerMaxDelayS);
    expect(MOTION.pageDurationS).toBe(0.45);
    expect(MOTION.revealDurationS).toBe(0.8);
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
    expect(MOTION.revealDurationS).toBe(0.8);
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

describe("visible motion pass", () => {
  it("tokens: 0.35 opacity, 40px rise, 0.8s blur/scale, stagger capped 0.45", () => {
    expect(MOTION.revealFromOpacity).toBe(0.35);
    expect(MOTION.revealRisePx).toBe(40);
    expect(MOTION.revealDurationS).toBe(0.8);
    expect(MOTION.staggerStepS).toBe(0.1);
    expect(MOTION.staggerMaxDelayS).toBe(0.45);
    expect(staggerDelayS(100)).toBe(0.45);
  });
  it("distance prop is real, no deprecated hardcode, reduced renders unwrapped", () => {
    const src = readFileSync("src/components/scroll-reveal.tsx", "utf8");
    expect(src).toContain("distance = MOTION.revealRisePx");
    expect(src).toContain("y: distance");
    expect(src).not.toContain("@deprecated");
    expect(src).not.toContain("DIST.soft");
    expect(src).toContain("if (reduced) return <div");
    expect(src).not.toContain("opacity: 0");
  });
  it("coverage: trust/faq/policy/footer/PageShell/cart summary; checkout+LCP gallery excluded", () => {
    const home = readFileSync("src/app/page.tsx", "utf8");
    expect(home).toContain('aria-label="About Pickloo"');
    expect(home).toContain("<ScrollStagger");
    expect(readFileSync("src/app/faq/page.tsx", "utf8")).toContain("ScrollStaggerItem");
    expect(readFileSync("src/components/policy-page.tsx", "utf8")).toContain("<ScrollReveal");
    expect(readFileSync("src/components/footer.tsx", "utf8")).toContain("<ScrollReveal");
    expect(readFileSync("src/components/ui.tsx", "utf8")).toContain("revealHeader");
    expect(readFileSync("src/app/checkout/page.tsx", "utf8")).toContain("revealHeader={false}");
    expect(readFileSync("src/app/cart/page.tsx", "utf8")).toContain("<ScrollReveal><aside");
    const detail = readFileSync("src/app/products/[slug]/page.tsx", "utf8");
    expect(detail).not.toContain("<ScrollReveal><ProductGallery");
    expect(detail).toContain("<ScrollStagger>");
    expect(detail).toContain("Shown at checkout by district");
    expect(detail).not.toContain(">Confirmed by phone<");
    const card = readFileSync("src/components/product-card.tsx", "utf8");
    expect(card).toContain("whileTap={reduced ? undefined : { scale: MOTION.cardTapScale }}");
  });
});

describe("reveal: first visit enters, return rests, never replays", () => {
  it("session route memory + mount modes, VIEWPORT unchanged, no storage/id", () => {
    const src = readFileSync("src/components/scroll-reveal.tsx", "utf8");
    // Module-scope session memory keyed by pathname only; reload forgets.
    expect(src).toContain("const seenRoutes = new Set<string>()");
    expect(src).toContain("function claimRoutePass(pathname: string)");
    expect(src).toContain("queueMicrotask");
    expect(src).toContain("window.location.pathname");
    expect(src).not.toContain("usePathname");
    // Three mount modes decided before paint.
    expect(src).toContain('type MountMode = "rest" | "enter" | "scroll"');
    expect(src).toContain("useMountMode");
    expect(src).toContain("useLayoutEffect");
    expect(src).toContain("window.innerHeight * 1.15");
    expect(src).toContain('claimRoutePass(window.location.pathname) ? "enter" : "rest"');
    // enter + rest both target REVEALED on mount; only rest is zero-duration.
    expect(src).toContain('animate={mode === "scroll" ? undefined : REVEALED}');
    expect(src).toContain('animate={mode === "scroll" ? undefined : "show"}');
    expect(src).toContain('transition={mode === "rest"');
    expect(src).toContain("duration: 0, delay: 0");
    expect(src).toContain('<AlreadySeen.Provider value={mode === "rest"}>');
    expect(src).toContain('staggerChildren: mode === "rest" ? 0 : MOTION.staggerStepS');
    expect(src).toContain("duration: alreadySeen ? 0 : MOTION.revealDurationS");
    // Invariants: no storage, no per-call-site id, no exit, VIEWPORT exact.
    expect(src).not.toContain("localStorage");
    expect(src).not.toContain("sessionStorage");
    expect(src).not.toContain("revealId");
    expect(src).not.toContain("once: false");
    expect(src).not.toContain("AnimatePresence");
    expect(src).not.toContain("opacity: 0");
    expect(VIEWPORT).toEqual({ once: true, amount: 0.05, margin: "0px 0px 15% 0px" });
  });
});

describe("cinematic motion-graphics system", () => {
  it("variants end at opacity 1, blur/clip/scale, VIEWPORT untouched, reduced static", () => {
    const src = readFileSync("src/components/scroll-reveal.tsx", "utf8");
    expect(src).toContain('export type RevealVariant = "rise" | "left" | "right" | "zoom" | "clip"');
    expect(src).toContain("blur(${MOTION.revealBlurPx}px)");
    expect(src).toContain('clipPath: "inset(0% 0% 88% 0%)"');
    expect(src).toContain("opacity: 1, x: 0, y: 0, scale: 1");
    expect(VIEWPORT).toEqual({ once: true, amount: 0.05, margin: "0px 0px 15% 0px" });
    const css = readFileSync("src/app/globals.css", "utf8");
    for (const k of [".cine-glow", ".cine-card:hover", ".cine-btn:hover", "@media (hover:hover)", "prefers-reduced-motion: reduce"]) expect(css).toContain(k);
    const hero = readFileSync("src/components/motion/hero-intro.tsx", "utf8");
    expect(hero).toContain("clipPath");
    expect(hero).toContain("MOTION.heroBlurPx");
    expect(readFileSync("src/app/checkout/page.tsx", "utf8")).toContain("revealHeader={false}");
  });
});
