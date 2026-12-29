/**
 * PROMPT 4 animation constants — transform/opacity only, 120–300ms
 * ease-out entrances, prefers-reduced-motion respected everywhere
 * (useReducedMotion in client leaves + CSS media query in globals.css).
 * Pure helpers so tests can pin the spec without a DOM.
 */
export const MOTION = {
  /** Hero fade+rise distance (px) and per-item stagger (s). */
  heroRisePx: 44,
  heroStaggerS: 0.13,
  heroDurationS: 0.9,
  /** Product card hover lift (px), tap scale, image hover scale. */
  cardHoverLiftPx: 8,
  cardTapScale: 0.985,
  /** Add-to-cart / Buy Now press scale (mobile hover equivalent). */
  buttonTapScale: 0.97,
  cardImageHoverScale: 1.07,
  /** Cart badge pop keyframes: 1 -> 1.2 -> 1. */
  badgePopKeyframes: [1, 1.2, 1] as const,
  badgePopDurationS: 0.24,
  /** Cart drawer slide-in from the right. */
  drawerDurationS: 0.24,
  /** Size switcher / quick view / add-to-cart label crossfade. */
  crossfadeDurationS: 0.15,
  /** How long the "Added" confirmation holds before Proceed to Checkout takes over. */
  addSuccessHoldMs: 700,
  /** Product image load fade starts here (near-opaque: no flash, no CLS). */
  imageFadeFromOpacity: 0.98,
  imageFadeDurationS: 0.2,
  /** Image skeleton shimmer sweep (s), via --shimmer-duration in globals.css. */
  skeletonShimmerDurationS: 1.4,
  /** Scroll reveal starts here, not at 0: content stays readable mid-animation. */
  revealFromOpacity: 0.35,
  /** Mobile bottom-nav active label scale. */
  bottomNavActiveScale: 1.1,
  bottomNavDurationS: 0.15,
  /** Professional upgrade: page entrance + scroll reveal + stagger. */
  pageRisePx: 18,
  pageDurationS: 0.45,
  revealRisePx: 40,
  revealDurationS: 0.8,
  staggerStepS: 0.1,
  staggerMaxDelayS: 0.45,
  /** Cinematic reveal: soft-focus settle + slight scale (filter/transform only). */
  revealBlurPx: 7,
  revealFromScale: 0.965,
  heroBlurPx: 10,
} as const;

/** Stagger delay for item i, capped so long grids never feel slow. */
export function staggerDelayS(index: number): number {
  return Math.min(Math.max(index, 0) * MOTION.staggerStepS, MOTION.staggerMaxDelayS);
}

/** Ease-out curve shared by entrances (motion cubic-bezier form). */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * Transition for an entrance/crossfade. Reduced motion collapses the
 * duration to 0 so state changes are instant (callers also drop the
 * transform offset when reduced).
 */
export function motionTransition(
  durationS: number,
  reducedMotion: boolean | null,
  delayS = 0,
): { duration: number; delay: number; ease: typeof EASE_OUT } {
  if (reducedMotion) return { duration: 0, delay: 0, ease: EASE_OUT };
  return { duration: durationS, delay: delayS, ease: EASE_OUT };
}

/**
 * Shared-element view-transition name for a product image. Unique per
 * slug and a valid CSS custom-ident (slug chars outside [a-z0-9-] are
 * replaced). Callers must render it at most once per page — duplicate
 * names make the browser skip the transition — so ProductCard only
 * opts in where each product appears once (shop grid, related row).
 */
export function productViewTransitionName(slug: string): string {
  const safe = slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  return `product-image-${safe || "item"}`;
}

/**
 * LEGACY token set. Scroll reveals now use MOTION above (owner-approved
 * visible-motion pass: 0.35 opacity, 24px, 0.5s). DUR remains for the
 * plane flight and account-row exit; do not retime those via reveal tokens.
 */
export const DUR = { fast: 0.16, base: 0.28, slow: 0.44 } as const;
export const DIST = { xs: 4, sm: 8, soft: 12, md: 14, lg: 24 } as const;
export const STAGGER = { step: 0.055, max: 0.28 } as const;
export const EASE = { out: EASE_OUT, inOut: [0.65, 0, 0.35, 1] as const } as const;
/**
 * Scroll-reveal trigger.
 * once: true — a section that has been seen never returns to hidden,
 * so scrolling either direction can never blank readable content.
 * amount: 0.05 — tall sections (shop grid 1530px on phone) cannot reach
 * 25% in view at page top; 5% is enough to know it is arriving.
 * margin bottom +15% — fires slightly BEFORE on screen so entrance is
 * finished by readable time; negative margin left sections invisible
 * inside viewport.
 */
export const VIEWPORT = { once: true, amount: 0.05, margin: "0px 0px 15% 0px" } as const;
