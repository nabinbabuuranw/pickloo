"use client";

import { PERIODS, type PeriodId } from "@/lib/periods";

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
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      <span className="text-sm font-semibold">{label}</span>
      {PERIODS.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={value === p.id}
          onClick={() => onChange(p.id)}
          className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary-dark ${
            value === p.id
              ? "border-primary-dark bg-primary-dark text-white"
              : "border-charcoal/25 bg-white hover:border-primary-dark hover:text-primary-dark"
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
