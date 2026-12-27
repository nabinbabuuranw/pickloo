/**
 * Reporting periods in Nepal time (UTC+5:45, no DST). Shared by the
 * dashboard / payments / orders APIs and their UI toggles so "today"
 * always means the Nepal calendar day, never the server's UTC day.
 */
export const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;
export const DAY_MS = 86_400_000;

export type PeriodId = "today" | "7d" | "30d" | "all";

export const PERIODS: { id: PeriodId; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "all", label: "All time" },
];

export function parsePeriod(
  value: string | null | undefined,
  fallback: PeriodId = "today",
): PeriodId {
  return value === "today" || value === "7d" || value === "30d" || value === "all"
    ? value
    : fallback;
}

export function periodLabel(period: PeriodId): string {
  return PERIODS.find((p) => p.id === period)?.label ?? "Today";
}

/** Midnight in Nepal (UTC+5:45, no DST) as a UTC instant. */
export function startOfNepalDay(now = new Date()): Date {
  const nepal = new Date(now.getTime() + NEPAL_OFFSET_MS);
  return new Date(
    Date.UTC(nepal.getUTCFullYear(), nepal.getUTCMonth(), nepal.getUTCDate()) -
      NEPAL_OFFSET_MS,
  );
}

/**
 * Half-open [from, to) range for a period, aligned to Nepal midnights.
 * "7d" = today plus the previous 6 Nepal days; "30d" likewise.
 * "all" returns null bounds (no date filter).
 */
export function periodRange(
  period: PeriodId,
  now = new Date(),
): { from: Date | null; to: Date | null } {
  if (period === "all") return { from: null, to: null };
  const dayStart = startOfNepalDay(now);
  const days = period === "today" ? 1 : period === "7d" ? 7 : 30;
  return {
    from: new Date(dayStart.getTime() - (days - 1) * DAY_MS),
    to: new Date(dayStart.getTime() + DAY_MS),
  };
}
