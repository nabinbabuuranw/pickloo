"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "motion/react";
import { DUR, EASE } from "@/lib/motion";

interface Box { left: number; top: number; width: number; height: number }
interface Flight { id: number; src: string; from: Box; dx: number; dy: number; scale: number }

/**
 * A product image flies from where it was tapped to the cart icon.
 * Transform/opacity only: the clone is fixed at the source rect and motion
 * animates x/y/scale, never left/top/width/height. pointer-events-none, so
 * it can never intercept a tap. Skipped entirely under reduced motion or
 * when no cart target is on screen (never animate to a guess).
 */
function rectOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

export function useFlyToCart() {
  const reduced = useReducedMotion();
  const [flights, setFlights] = useState<Flight[]>([]);
  const idRef = useRef(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const fly = useCallback((sourceEl: HTMLElement | null) => {
    if (reduced || !sourceEl) return;
    const targets = [...document.querySelectorAll<HTMLElement>("[data-cart-target]")];
    const target = targets.find((el) => {
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
    });
    if (!target) return;
    const from = rectOf(sourceEl);
    const to = rectOf(target);
    if (from.width === 0 || from.height === 0) return;
    const img = sourceEl.querySelector("img");
    const src = img?.currentSrc || img?.src;
    if (!src) return;
    const id = ++idRef.current;
    setFlights((list) => [...list, {
      id, src, from,
      dx: to.left + to.width / 2 - (from.left + from.width / 2),
      dy: to.top + to.height / 2 - (from.top + from.height / 2),
      scale: 24 / from.width,
    }]);
    timers.current.push(window.setTimeout(
      () => setFlights((list) => list.filter((f) => f.id !== id)),
      (DUR.slow + 0.1) * 1000,
    ));
  }, [reduced]);

  const layer = typeof document === "undefined" || flights.length === 0 ? null : createPortal(
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60]">
      {flights.map((f) => (
        // eslint-disable-next-line @next/next/no-img-element
        <motion.img
          key={f.id}
          src={f.src}
          alt=""
          initial={{ x: 0, y: 0, scale: 1, opacity: 0.9 }}
          animate={{ x: f.dx, y: f.dy, scale: f.scale, opacity: 0.9 }}
          transition={{ duration: DUR.slow, ease: EASE.out }}
          style={{
            position: "fixed", left: f.from.left, top: f.from.top,
            width: f.from.width, height: f.from.height,
            borderRadius: 12, objectFit: "cover",
          }}
        />
      ))}
    </div>,
    document.body,
  );

  return { fly, layer };
}
