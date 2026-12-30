/** Finger-drag tilt for the jar photo: offset + velocity, hard-capped. */
export const TILT_MAX_Y_DEG = 12;
export const TILT_MAX_X_DEG = 8;
export const TILT_SPRING_MS = 300;
export const TILT_DRAG_THRESHOLD_PX = 8;
export const TILT_SWIPE_PX = 60;

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

/**
 * dx/dy: total drag offset in px. vx/vy: finger velocity in px/ms.
 * A fast flick tilts further than a slow drag to the same point.
 */
export function tiltFromDrag(dx: number, dy: number, vx: number, vy: number) {
  return {
    rotateY: clamp(dx * 0.04 + vx * 6, TILT_MAX_Y_DEG),
    rotateX: clamp(-dy * 0.03 - vy * 4, TILT_MAX_X_DEG),
  };
}
