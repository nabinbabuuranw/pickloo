"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";

const STORAGE_KEY = "pickloo:support-fab";
/** The button is h-16 w-16. Keep these in step with the class names. */
const SIZE = 64;
const EDGE = 8;
/** Movement in px that turns a tap into a drag. */
const DRAG_THRESHOLD = 8;

interface Point { x: number; y: number }

/**
 * Drag-to-move for the fixed support button.
 *
 * - pointer events: mouse, touch and pen through one set of handlers
 * - below DRAG_THRESHOLD px of movement the gesture stays a click, so a tap,
 *   the keyboard and a screen reader all still open the chat
 * - during a drag the element is moved by writing style.transform directly, so
 *   nothing re-renders; React state is set once, on release
 * - the position is stored as a viewport fraction, so rotation and a different
 *   phone restore something sensible instead of a pixel position off screen
 * - clamped on restore, width resize and rotation (never on a height-only
 *   URL-bar resize) so it can never rest off screen, under
 *   the bottom nav, or (on product pages) under the sticky add-to-cart bar
 */
export function useDraggableFab(reserveBottom: number) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [pos, setPos] = useState<Point | null>(null);
  const [snapping, setSnapping] = useState(false);
  const safeBottom = useRef(0);
  const posRef = useRef<Point | null>(null);
  const drag = useRef<{ id: number; startX: number; startY: number; origin: Point; moved: boolean } | null>(null);
  const movedRef = useRef(false);

  const clamp = useCallback((p: Point): Point => {
    const maxX = Math.max(EDGE, window.innerWidth - SIZE - EDGE);
    const maxY = Math.max(EDGE, window.innerHeight - SIZE - reserveBottom - safeBottom.current);
    return { x: Math.min(Math.max(p.x, EDGE), maxX), y: Math.min(Math.max(p.y, EDGE), maxY) };
  }, [reserveBottom]);

  const apply = useCallback((p: Point) => {
    const el = ref.current;
    if (el) el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
  }, []);

  const commit = useCallback((p: Point | null) => {
    posRef.current = p;
    setPos(p);
  }, []);

  // Read the safe-area inset once, after mount.
  useEffect(() => {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--safe-bottom");
    safeBottom.current = Number.parseFloat(raw) || 0;
  }, []);

  // Restore a stored position, clamped to this viewport.
  useEffect(() => {
    let raw: string | null = null;
    try { raw = window.localStorage.getItem(STORAGE_KEY); } catch { return; }
    if (!raw) return;
    try {
      const f = JSON.parse(raw) as { fx?: number; fy?: number };
      if (typeof f.fx !== "number" || typeof f.fy !== "number") return;
      commit(clamp({ x: f.fx * window.innerWidth, y: f.fy * window.innerHeight }));
    } catch { /* a corrupt value is not worth a crash */ }
    // Restore once on mount; later reserve changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep it on screen when the viewport width or the bottom reserve changes:
  // rotation, a genuine width resize, navigating to/from a product page.
  // A height-only resize is the phone URL bar collapsing/expanding while
  // scrolling — reclamping then would drag the bubble up and down with the
  // scroll, so it must be ignored. Mount and orientation always clamp
  // (force), so the product-page reserve applies before first paint.
  useEffect(() => {
    let lastWidth = window.innerWidth;
    const reclamp = (force = false) => {
      if (!force && window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      if (posRef.current) commit(clamp(posRef.current));
    };
    reclamp(true);
    // Wrapped in arrows so the event object is never passed as `force`.
    const onResize = () => reclamp();
    const onOrientationChange = () => reclamp(true);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onOrientationChange);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onOrientationChange);
    };
  }, [clamp, commit]);

  const onPointerDown = useCallback((e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    movedRef.current = false;
    drag.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY,
      origin: { x: r.left, y: r.top }, moved: false };
    try { el.setPointerCapture(e.pointerId); } catch { /* capture is best-effort */ }
    setSnapping(false);
  }, []);

  const onPointerMove = useCallback((e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    d.moved = true;
    movedRef.current = true;
    // No state, no re-render: write the transform straight to the element.
    apply(clamp({ x: d.origin.x + dx, y: d.origin.y + dy }));
  }, [apply, clamp]);

  const onPointerUp = useCallback((e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    const el = ref.current;
    if (el?.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (!d.moved || !el) return; // a tap: let the click handler open the chat

    const r = el.getBoundingClientRect();
    // Snap to the nearer side so the button never rests in the middle of content.
    const target = clamp({
      x: r.left + r.width / 2 < window.innerWidth / 2 ? EDGE : window.innerWidth - SIZE - EDGE,
      y: r.top,
    });
    setSnapping(true);
    commit(target);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        fx: target.x / window.innerWidth,
        fy: target.y / window.innerHeight,
      }));
    } catch { /* storage unavailable: position lasts for this page only */ }
    window.setTimeout(() => setSnapping(false), 260);
  }, [clamp, commit]);

  const onPointerCancel = useCallback(() => {
    const wasMoved = drag.current?.moved ?? false;
    drag.current = null;
    movedRef.current = false;
    // A cancelled drag must not strand the button mid-flight: put it back
    // where state says it rests (or clear the transform for the default).
    if (wasMoved) {
      const el = ref.current;
      if (el) {
        if (posRef.current) apply(posRef.current);
        else el.style.transform = "";
      }
    }
  }, [apply]);

  /** True when the click that is about to fire was really the end of a drag. */
  const wasDragged = useCallback(() => {
    const moved = movedRef.current;
    movedRef.current = false;
    return moved;
  }, []);

  const reset = useCallback(() => {
    try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    const el = ref.current;
    if (el) el.style.transform = "";
    commit(null);
  }, [commit]);

  return {
    ref, pos, snapping, reset, wasDragged,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  };
}
