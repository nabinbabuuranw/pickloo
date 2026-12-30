"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/lib/motion";
import { formatNpr } from "@/lib/money";

const ROLL_S = 0.28;

/**
 * Rupee amount rolls only the digits that changed (odometer per digit):
 * unchanged digits stay perfectly still, changed digits roll up when the
 * amount grows and down when it shrinks. First paint is flat — no count-up,
 * no roll on load. With `rollKey`, the previous amount is remembered in
 * sessionStorage so a size switch (a navigation) still rolls from the old
 * price; without it, only in-place changes roll. Reduced motion is instant.
 */
export function MoneyValue({
  paisa,
  className = "",
  rollKey,
}: {
  paisa: number;
  className?: string;
  rollKey?: string;
}) {
  const reduced = useReducedMotion();
  const [from, setFrom] = useState<number | null>(null);
  const prevRef = useRef<number | null>(null);
  const firstRef = useRef(true);

  useEffect(() => {
    let prev = prevRef.current;
    if (firstRef.current && rollKey) {
      try {
        const stored = sessionStorage.getItem(`pickloo:money:${rollKey}`);
        if (stored !== null && Number.isFinite(Number(stored))) prev = Number(stored);
      } catch { /* storage blocked: first paint flat */ }
    }
    firstRef.current = false;
    prevRef.current = paisa;
    if (rollKey) {
      try { sessionStorage.setItem(`pickloo:money:${rollKey}`, String(paisa)); } catch { /* ignore */ }
    }
    if (prev === null || prev === paisa || reduced) return;
    setFrom(prev);
    const id = window.setTimeout(() => setFrom(null), ROLL_S * 1000 + 60);
    return () => window.clearTimeout(id);
  }, [paisa, reduced, rollKey]);

  const text = formatNpr(paisa);
  const rolling = from !== null && from !== paisa && !reduced;
  const oldText = rolling ? formatNpr(from) : text;
  const dir = rolling && paisa < from ? -1 : 1; // grow: roll up; shrink: roll down

  // Align from the right so a digit is compared with the digit in its place.
  const chars = [...text];
  const oldChars = [...oldText];
  const offset = oldChars.length - chars.length;

  return (
    <span
      className={`inline-flex tabular-nums ${className}`}
      role="text"
      aria-label={text}
      data-money-value={paisa}
    >
      <span aria-hidden="true" className="inline-flex">
        {chars.map((ch, i) => {
          const old = oldChars[i + offset];
          const changed = rolling && old !== ch;
          if (!changed) {
            return (
              <span key={i} className="inline-block whitespace-pre" data-digit="static">
                {ch}
              </span>
            );
          }
          return (
            <span
              key={`${i}-${old}-${ch}`}
              data-digit="roll"
              className="relative inline-block overflow-hidden whitespace-pre"
              style={{ height: "1em", lineHeight: 1, verticalAlign: "baseline" }}
            >
              {/* invisible sizer keeps the column width/height of the new digit */}
              <span className="invisible">{ch}</span>
              <motion.span
                className="absolute inset-x-0 top-0"
                initial={{ y: `${dir * 100}%` }}
                animate={{ y: "0%" }}
                transition={{ duration: ROLL_S, ease: EASE_OUT }}
              >
                {ch}
              </motion.span>
              {old !== undefined && (
                <motion.span
                  className="absolute inset-x-0 top-0"
                  initial={{ y: "0%" }}
                  animate={{ y: `${-dir * 100}%` }}
                  transition={{ duration: ROLL_S, ease: EASE_OUT }}
                >
                  {old}
                </motion.span>
              )}
            </span>
          );
        })}
      </span>
    </span>
  );
}
