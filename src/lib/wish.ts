import { newYearPhase } from "@/lib/new-year";

/** The query-string surface of the shareable wish page. */
export const WISH_LIMITS = { to: 40, from: 40, message: 240 } as const;

export const WISH_THEMES = ["marigold", "chilli", "midnight", "cream", "golden", "love", "celebration"] as const;
export type WishTheme = (typeof WISH_THEMES)[number];

export const WISH_DEFAULTS = {
  to: "Pickloo friends",
  from: "Pickloo",
  message: "May 2027 be kind to you and yours.",
  theme: "marigold" as WishTheme,
} as const;

/** Pickloo's own colours, all from the palette in globals.css. */
export const WISH_PALETTE: Record<WishTheme, { bg: string; ink: string; accent: string; rule: string }> = {
  marigold: { bg: "#171717", ink: "#fff8f2", accent: "#f5b301", rule: "#c9a227" },
  chilli: { bg: "#7a1026", ink: "#fff8f2", accent: "#f5b301", rule: "#f5b301" },
  midnight: { bg: "#0a0a0a", ink: "#fff8f2", accent: "#c9a227", rule: "#c9a227" },
  cream: { bg: "#fff8f2", ink: "#252525", accent: "#c22e16", rule: "#c9a227" },
  golden: { bg: "#1a1205", ink: "#fff8f2", accent: "#f5b301", rule: "#f5b301" },
  love: { bg: "#2b0714", ink: "#fff1f2", accent: "#fb7185", rule: "#fda4af" },
  celebration: { bg: "#071a12", ink: "#f0fdf4", accent: "#f5b301", rule: "#299a4a" },
};

export type Wish = { to: string; from: string; message: string; theme: WishTheme };

/**
 * One param in, one safe string out. Markup is dropped rather than escaped:
 * this value is rendered by React, by the OG image and into the share text,
 * and only the first of those escapes for us.
 */
export function cleanParam(value: string | null | undefined, max: number): string {
  if (!value) return "";
  const flat = value
    .replace(/<[^>]*>/g, " ")
    .replace(/[<>&"'`]/g, "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Array.from, not slice: never cut a surrogate pair in half.
  return Array.from(flat).slice(0, max).join("").trim();
}

export function cleanTheme(value: string | null | undefined): WishTheme {
  return (WISH_THEMES as readonly string[]).includes(value ?? "")
    ? (value as WishTheme)
    : WISH_DEFAULTS.theme;
}

export function parseWish(params: Record<string, string | string[] | undefined>): Wish {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return {
    to: cleanParam(one(params.to), WISH_LIMITS.to) || WISH_DEFAULTS.to,
    from: cleanParam(one(params.from), WISH_LIMITS.from) || WISH_DEFAULTS.from,
    message: cleanParam(one(params.message), WISH_LIMITS.message) || WISH_DEFAULTS.message,
    theme: cleanTheme(one(params.theme)),
  };
}

/** The page lives exactly as long as the theme window: 26 December to 4 January. */
export function wishPageOpen(nowMs: number = Date.now()): boolean {
  return newYearPhase(nowMs) !== "off";
}
