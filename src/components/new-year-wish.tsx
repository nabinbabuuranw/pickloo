"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { newYearWishPhase } from "@/lib/new-year";

/**
 * New Year's Day wish. One per device, not one per IP: Nepali carriers run
 * CGNAT, so thousands of customers share one public address and an IP check
 * would show this to one person and hide it from everyone else on that carrier.
 *
 * Deliberately not a modal: no veil, no scroll lock, no focus trap, no focus
 * steal. A toast in the bottom-left corner, dismissible three ways, gone by
 * itself in eight seconds. The page under it stays fully usable.
 */
const WISH_KEY = "pickloo-ny2027-wish";
const AUTO_DISMISS_MS = 8000;
const AUTO_DISMISS_REDUCED_MS = 12000;
const EXIT_MS = 240;

/** Survives client-side navigation when storage is unavailable. */
let shownThisLoad = false;

export function NewYearWish() {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);

  // Show at most once, and only on 1 January. Re-checked every 30s so a
  // visitor already on the page at midnight still gets it.
  useEffect(() => {
    function evaluate() {
      if (doneRef.current || shownThisLoad) return;
      if (newYearWishPhase() !== "on") return;
      let already: string | null = null;
      try { already = localStorage.getItem(WISH_KEY); } catch { /* storage blocked */ }
      if (already) { doneRef.current = true; return; }
      // Recorded before it is shown: a reload mid-animation must not repeat it.
      try { localStorage.setItem(WISH_KEY, "1"); } catch { /* private mode: once per load */ }
      shownThisLoad = true;
      setOpen(true);
    }
    evaluate();
    const id = window.setInterval(evaluate, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const close = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    window.setTimeout(() => setOpen(false), EXIT_MS);
  }, []);

  // Auto-dismiss. Reduced motion gets longer: nothing moves to cue it.
  useEffect(() => {
    if (!open || leaving) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.setTimeout(close, reduced ? AUTO_DISMISS_REDUCED_MS : AUTO_DISMISS_MS);
    return () => window.clearTimeout(id);
  }, [open, leaving, close]);

  // Escape and tap-outside. Nothing is prevented, so the tap still lands on
  // whatever is underneath.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") close(); }
    function onPointerDown(e: PointerEvent) {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) close();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, close]);

  if (!open) return null;

  return (
    <div
      ref={cardRef}
      data-new-year-wish
      data-leaving={leaving ? "1" : undefined}
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-gold/40 bg-charcoal-deep text-white shadow-dialog"
    >
      <div className="relative py-2.5 pl-4 pr-12">
        <p className="text-[13px] font-semibold leading-snug">
          Happy New Year <span data-ny-year className="text-brand-yellow">2027</span> from Pickloo.
          <span className="mt-0.5 hidden text-[11px] font-medium leading-snug text-white/75 sm:block">
            Wishing you a good year ahead.
          </span>
        </p>
        <button
          type="button"
          onClick={close}
          aria-label="Close New Year wish"
          className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>
    </div>
  );
}
