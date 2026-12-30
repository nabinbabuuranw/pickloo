/**
 * New Year 2027 theme window. THE ONLY PLACE TO CHANGE IT.
 *
 * Every surface reads `newYearPhase()`. After `endsAt` the bar renders
 * nothing, the hero eyebrow reverts to its normal line and the card ring goes
 * back to gold: the site is exactly as it was before this theme, with no
 * deploy and nothing to remember.
 *
 * Times are Asia/Kathmandu (UTC+05:45). The offset is written into the ISO
 * strings on purpose, so the window is an absolute instant and not a guess
 * about the server's clock or the visitor's.
 */
export const NEW_YEAR = {
  label: "2027",
  /** Theme can appear from this moment. */
  startsAt: "2026-12-26T00:00:00+05:45",
  /** Kathmandu midnight. The countdown targets this exact instant. */
  midnightAt: "2027-01-01T00:00:00+05:45",
  /** Theme is gone from this moment. 1 to 3 January is the "after" state. */
  endsAt: "2027-01-04T00:00:00+05:45",
  /** The wish toast shows only on 1 January: from midnight to this instant. */
  wishEndsAt: "2027-01-02T00:00:00+05:45",
} as const;

export type NewYearPhase = "off" | "before" | "after";

export function newYearPhase(nowMs: number = Date.now()): NewYearPhase {
  if (nowMs < Date.parse(NEW_YEAR.startsAt)) return "off";
  if (nowMs < Date.parse(NEW_YEAR.midnightAt)) return "before";
  if (nowMs < Date.parse(NEW_YEAR.endsAt)) return "after";
  return "off";
}

/** "on" only on 1 January, Kathmandu time. Everything else is "off". */
export function newYearWishPhase(nowMs: number = Date.now()): "on" | "off" {
  const t = nowMs;
  return t >= Date.parse(NEW_YEAR.midnightAt) && t < Date.parse(NEW_YEAR.wishEndsAt) ? "on" : "off";
}

/** Time left to Kathmandu midnight, clamped at zero. Pure, so it can be tested. */
export function timeToMidnight(nowMs: number = Date.now()): { h: number; m: number; s: number } {
  const left = Math.max(0, Date.parse(NEW_YEAR.midnightAt) - nowMs);
  const total = Math.floor(left / 1000);
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

/** "14h 03m 21s". Empty string once midnight has passed. */
export function countdownLabel(nowMs: number = Date.now()): string {
  const { h, m, s } = timeToMidnight(nowMs);
  if (h + m + s === 0) return "";
  return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}
