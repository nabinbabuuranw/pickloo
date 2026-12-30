import type { MouseEvent } from "react";

/**
 * Photo morph: the tapped product photo becomes the product page's big
 * photo. React pairs <ViewTransition> elements by name, and duplicate
 * names skip the transition — a page can show the same jar three times
 * (home collections, ritual row, family row) — so the name is given to
 * exactly one photo, the tapped one, at click time. MorphPhoto listens
 * for this event and commits the name before navigation starts.
 */
export const MORPH_EVENT = "pickloo:product-morph";

export type MorphDetail = { el: HTMLElement; slug: string };

export function activateProductMorph(
  event: MouseEvent<HTMLElement>,
  slug: string,
): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const link = event.currentTarget;
  const root = link.closest("[data-morph-root]") ?? link;
  const photo =
    root.querySelector<HTMLElement>(`[data-morph-photo="${slug}"]`) ??
    // Jar-size switch: visible photo is the current jar; it takes the
    // destination jar's name so it pairs with the next gallery.
    root.querySelector<HTMLElement>("[data-morph-photo]") ??
    link.querySelector<HTMLElement>("[data-morph-photo]");
  if (!photo) return false;
  window.dispatchEvent(
    new CustomEvent<MorphDetail>(MORPH_EVENT, { detail: { el: photo, slug } }),
  );
  return true;
}
