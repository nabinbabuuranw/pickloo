/**
 * Winter snow backdrop — every number and the season window.
 * THE ONE PLACE TO CHANGE IT.
 *
 * Pure helpers only, so tests can pin the spec without a DOM. The component
 * (src/components/snow-layer.tsx) owns the canvas; nothing else knows these
 * numbers.
 */

/** Owner kill switch: false renders nothing anywhere, with no code to delete. */
const ENABLED = true;

export const SNOW = {
  densityPer100k: 14,
  minCount: 28,
  maxCount: 90,
  maxDpr: 1.5,
  maxPixels: 1_400_000,
  frameMs: 33,
  lowFrameMs: 41,
  drawBudgetMs: 8,
  drawStopMs: 14,
  probeFrames: 45,
  minFallPx: 16,
  maxFallPx: 40,
  minDriftPx: 4,
  maxDriftPx: 10,
  minDriftS: 3,
  maxDriftS: 7,
  // Telegram-style mix: detailed 6-arm glyphs + tiny dots.
  minGlyphPx: 7,
  maxGlyphPx: 15,
  minDotPx: 1.5,
  maxDotPx: 3,
  dotShare: 0.45,
  minAlpha: 0.55,
  maxAlpha: 0.95,
  maxRotateRadS: 0.25,
  spritePx: 64,
} as const;

/** Kathmandu is UTC+05:45 all year. No DST, so a fixed offset is exact. */
const KATHMANDU_OFFSET_MS = 20_700_000;

export function kathmanduMonthDay(nowMs: number): { month: number; day: number } {
  const d = new Date(nowMs + KATHMANDU_OFFSET_MS);
  return { month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/**
 * Season window (Option B): 1 December 00:00 to 6 January 23:59:59,
 * Kathmandu time, every year.
 */
export function snowActive(nowMs: number = Date.now()): boolean {
  if (!ENABLED) return false;
  const { month, day } = kathmanduMonthDay(nowMs);
  return month === 12 || (month === 1 && day <= 6);
}

// Overlay runs across the whole website (owner request); only print and
// reduced-motion turn it off. Kept as an empty list for the component API.
export const SNOW_HIDDEN_ROUTES = [] as const;

export function snowHidden(pathname: string): boolean {
  return SNOW_HIDDEN_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

export function snowCount(width: number, height: number, low: boolean): number {
  const area = Math.max(1, width) * Math.max(1, height);
  const raw = Math.round((area / 100_000) * SNOW.densityPer100k);
  const capped = Math.min(SNOW.maxCount, Math.max(SNOW.minCount, raw));
  return low ? Math.max(10, Math.round(capped / 2)) : capped;
}

export function snowDpr(devicePixelRatio: number, width: number, height: number): number {
  const byPixels = Math.sqrt(SNOW.maxPixels / Math.max(1, width * height));
  const dpr = Math.min(SNOW.maxDpr, Math.max(1, devicePixelRatio || 1), byPixels);
  return Math.max(1, Math.floor(dpr * 100) / 100);
}

export type SnowQuality = "off" | "low" | "normal";

export function snowQuality(hints: {
  saveData?: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
}): SnowQuality {
  if (hints.saveData === true) return "off";
  const mem = hints.deviceMemory;
  const cores = hints.hardwareConcurrency;
  if (typeof mem === "number" && mem > 0 && mem <= 2) return "off";
  if (typeof cores === "number" && cores > 0 && cores <= 2) return "off";
  if (typeof mem === "number" && mem > 0 && mem <= 4) return "low";
  if (typeof cores === "number" && cores > 0 && cores <= 4) return "low";
  return "normal";
}
