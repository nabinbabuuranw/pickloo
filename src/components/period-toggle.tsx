"use client";

import { PERIODS, type PeriodId } from "@/lib/periods";
import { useSlidingPill } from "@/components/motion/sliding-pill";

/** Today / 7d / 30d / All toggle (Nepal-time periods) for admin lists. */
export function PeriodToggle({
  value,
  onChange,
  label = "Period",
}: {
  value: PeriodId;
  onChange: (period: PeriodId) => void;
  label?: string;
}) {
  const activeIndex = Math.max(0, PERIODS.findIndex((p) => p.id === value));
  const { containerRef, setItemRef, pill } = useSlidingPill(activeIndex, "bg-primary-dark");
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      <span className="text-sm font-semibold">{label}</span>
      <span ref={(el) => { containerRef.current = el; }} className="relative flex flex-wrap gap-2">
        {pill}
      {PERIODS.map((p, i) => (
        <button
          key={p.id}
          ref={setItemRef(i)}
          type="button"
          aria-pressed={value === p.id}
          onClick={() => onChange(p.id)}
          className={`relative z-10 min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary-dark ${
            value === p.id
              ? "border-transparent text-white"
              : "border-charcoal/25 hover:border-primary-dark hover:text-primary-dark"
          }`}
        >
          {p.label}
        </button>
      ))}
      </span>
    </div>
  );
}
