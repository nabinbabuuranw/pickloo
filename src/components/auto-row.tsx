"use client";

import {
  useEffect, useRef, useState,
  type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";

const STEP_INTERVAL_MS = 4500;
const RESUME_AFTER_MS = 6000;

/**
 * A snapping row that advances itself while nobody is touching it.
 *
 * It pauses while hovered, for six seconds after any touch, tap, drag or
 * focus, whenever the tab is hidden, and whenever the row is off screen.
 * It resumes by itself six seconds after the last interaction, which is
 * long enough to read a card and short enough that the row is never dead.
 *
 * Scroll-snap and native overflow mean the customer can take over at any
 * moment with a thumb, a trackpad or the keyboard; the auto-advance is
 * only ever a nudge on top of a normal scroll container.
 */
export function AutoRow({
  children,
  label,
  className = "",
}: {
  children: ReactNode[];
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const hovering = useRef(false);
  const pausedUntil = useRef(0);
  const [onScreen, setOnScreen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting),
      { rootMargin: "80px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !onScreen) return;
    const id = window.setInterval(() => {
      const el = ref.current;
      if (!el || document.hidden || hovering.current) return;
      if (Date.now() < pausedUntil.current) return;
      if (el.scrollWidth <= el.clientWidth + 8) return; // a grid, not a row
      const first = el.firstElementChild as HTMLElement | null;
      const step = first ? first.offsetWidth + 16 : el.clientWidth;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + step, behavior: "smooth" });
    }, STEP_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [reduced, onScreen]);

  const hold = (ms = RESUME_AFTER_MS) => {
    pausedUntil.current = Date.now() + ms;
  };

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    hold();
    if (e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    const startX = e.clientX;
    const startLeft = el.scrollLeft;
    const move = (ev: PointerEvent) => { el.scrollLeft = startLeft - (ev.clientX - startX); };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      tabIndex={0}
      onPointerEnter={() => { hovering.current = true; }}
      onPointerLeave={() => { hovering.current = false; hold(); }}
      onPointerDown={onPointerDown}
      onFocusCapture={() => hold()}
      onWheel={() => hold(2000)}
      className={`no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-dark sm:grid sm:grid-cols-3 sm:overflow-visible ${reduced ? "" : "scroll-smooth"} ${className}`}
    >
      {children.map((child, i) => (
        <div key={i} className="w-[85%] shrink-0 snap-start sm:w-auto">
          {child}
        </div>
      ))}
    </div>
  );
}
