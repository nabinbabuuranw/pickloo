/**
 * Light haptic tick for a deliberate tap (size snap).
 * Only ever called from a user-gesture handler, never on load.
 * Reduced motion means no tick at all; unsupported browsers no-op.
 */
export function hapticTick(reducedMotion: boolean | null | undefined): boolean {
  if (reducedMotion) return false;
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return false;
  try {
    return navigator.vibrate(10);
  } catch {
    return false;
  }
}
