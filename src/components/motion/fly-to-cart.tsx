"use client";
import { DUR } from "@/lib/motion";
import { PLANE_PATH } from "./plane";

const MAX_CONCURRENT = 2;
let inFlight = 0;

function prefersReducedMotion() {
  return typeof window !== "undefined"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The visible cart indicator: a hidden element has a zero rect, so filter it out. */
function cartTarget(): HTMLElement | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-cart-target]"));
  const visible = nodes.filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
  });
  return visible.find((el) => el.dataset.cartTarget === "header") ?? visible[0] ?? null;
}

function badgeOf(target: HTMLElement): HTMLElement | null {
  return target.querySelector<HTMLElement>("[data-cart-badge]");
}

/**
 * Fly a plane from sourceEl to the cart icon. Decoration only: the badge
 * count and the header live region carry the real feedback, so every skip
 * path below still leaves the customer with correct, instant confirmation.
 * Reduced motion / cap reached / no visible target / source >1.5 viewports
 * away / distance <80px all return before any element is created.
 * Measurement happens once, before the animation starts.
 */
export function flyToCart(sourceEl: HTMLElement | null): void {
  if (typeof window === "undefined" || prefersReducedMotion()) return;
  if (inFlight >= MAX_CONCURRENT) return;
  const target = cartTarget();
  if (!target) return;
  if (!sourceEl) return;

  const from = sourceEl.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (from.width === 0 || from.height === 0) return;
  if (Math.abs(from.top - to.top) > window.innerHeight * 1.5) return;

  const startX = from.left + from.width / 2;
  const startY = from.top + from.height / 2;
  const endX = to.left + to.width / 2;
  const endY = to.top + to.height / 2;
  const dx = endX - startX;
  const dy = endY - startY;
  const distance = Math.hypot(dx, dy);
  if (distance < 80) return;

  const arc = Math.min(160, Math.max(36, distance * 0.18));
  const midX = startX + dx * 0.55;
  const midY = startY + dy * 0.45 - arc;

  const plane = document.createElement("div");
  plane.setAttribute("aria-hidden", "true");
  plane.style.cssText = [
    "position:fixed", "left:0", "top:0", "z-index:70",
    "width:24px", "height:24px", "pointer-events:none",
    "color:var(--color-primary-dark, #c22e16)",
  ].join(";");
  plane.innerHTML =
    `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="${PLANE_PATH}"/></svg>`;
  document.body.appendChild(plane);

  const heading = Math.atan2(dy, dx) * (180 / Math.PI);
  const kf = (x: number, y: number, deg: number, scale: number) => ({
    transform: `translate3d(${x - 12}px, ${y - 12}px, 0) rotate(${deg}deg) scale(${scale})`,
  });

  inFlight += 1;
  const animation = plane.animate([
    { ...kf(startX, startY, heading - 12, 0.7), offset: 0 },
    { ...kf(midX, midY, heading - 24, 1), offset: 0.55 },
    { ...kf(endX, endY, heading, 0.85), offset: 1 },
  ], {
    duration: DUR.slow * 1000 + 180,
    easing: "cubic-bezier(0.32, 0.72, 0.2, 1)",
    fill: "both",
  });

  const done = () => {
    plane.remove();
    inFlight = Math.max(0, inFlight - 1);
  };
  animation.finished.then(() => {
    done();
    const badge = badgeOf(target);
    if (badge) {
      badge.animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }],
        { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    }
  }).catch(done);
}
