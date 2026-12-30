"use client";
import { useEffect, useState } from "react";
import { NEW_YEAR, countdownLabel, newYearPhase, type NewYearPhase } from "@/lib/new-year";

const DISMISS_KEY = "pickloo-ny2027-dismissed";

/**
 * Seasonal bar above the header. Server decides the phase and passes it in, so
 * there is no insertion after hydration and therefore no layout shift. The only
 * client work is the ticking countdown and the dismiss click.
 */
export function NewYearBar({ phase, initialLabel }: { phase: Exclude<NewYearPhase, "off">; initialLabel: string }) {
  const [live, setLive] = useState<NewYearPhase>(phase);
  const [label, setLabel] = useState(initialLabel);

  useEffect(() => {
    const tick = () => { setLive(newYearPhase()); setLabel(countdownLabel()); };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* private mode: still hide this visit */ }
    document.documentElement.dataset.nyDismissed = "1";
  }

  if (live === "off") return null;

  return (
    <div data-new-year-bar role="region" aria-label={`New Year ${NEW_YEAR.label}`}
      className="relative z-30 border-b border-gold/40 bg-primary-dark text-white">
      <div className="mx-auto flex max-w-7xl items-start gap-2 px-4 py-1.5 sm:px-6">
        <div className="min-w-0 flex-1 py-1.5">
          <p className="text-[13px] font-semibold leading-snug">
            {live === "before"
              ? `Happy New Year ${NEW_YEAR.label} from Pickloo. Cash on delivery across Nepal.`
              : "Cash on delivery across Nepal."}
          </p>
          {live === "before" && label && (
            <p className="mt-0.5 text-[12px] font-bold tabular-nums text-brand-yellow" suppressHydrationWarning>
              {label} to midnight in Nepal
            </p>
          )}
        </div>
        <button type="button" onClick={dismiss} aria-label={`Dismiss New Year ${NEW_YEAR.label} message`}
          className="-mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>
    </div>
  );
}
