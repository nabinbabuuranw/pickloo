/**
 * Momentum projection for snapping card rows: where a flick lands.
 * Project the scroll position forward by the release velocity decaying
 * over ~180ms, then snap to the nearest card. A slow drag lands on the
 * nearest card; a fast flick skips ahead. Pure, so tests pin it.
 */
export function projectedSnapLeft(
  scrollLeft: number,
  velocityPxPerMs: number,
  step: number,
  maxLeft: number,
): number {
  if (step <= 0) return Math.max(0, Math.min(maxLeft, scrollLeft));
  const projected = scrollLeft + velocityPxPerMs * 180;
  const snapped = Math.round(projected / step) * step;
  return Math.max(0, Math.min(maxLeft, snapped));
}

/** Release velocity from the last two pointer samples (px/ms, scroll space). */
export function flickVelocity(samples: { x: number; t: number }[]): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  const first = samples.find((s) => last.t - s.t <= 100) ?? samples[0];
  const dt = last.t - first.t;
  if (dt <= 0) return 0;
  // Pointer moving left (x falling) scrolls content forward (+scrollLeft).
  return -(last.x - first.x) / dt;
}

/** Rubber-band resistance: past the edge the row follows at half speed, capped. */
export function rubberBandOffset(overscrollPx: number): number {
  const capped = Math.max(-120, Math.min(120, overscrollPx));
  return capped * 0.5;
}
