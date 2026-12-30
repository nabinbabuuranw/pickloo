import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cleanParam, cleanTheme, parseWish, wishPageOpen, WISH_DEFAULTS, WISH_LIMITS, WISH_THEMES,
} from "@/lib/wish";

describe("wish query string", () => {
  it("drops markup instead of trusting it", () => {
    expect(cleanParam("<script>alert(1)</script>Rita", 40)).toBe("alert(1) Rita");
    expect(cleanParam('Rita "the" <b>best</b>', 40)).toBe("Rita the best");
    expect(cleanParam("line\nbreak\tand  spaces", 40)).toBe("line break and spaces");
  });

  it("clamps by code point, never mid-character", () => {
    expect(cleanParam("x".repeat(200), WISH_LIMITS.to)).toHaveLength(WISH_LIMITS.to);
    expect(cleanParam("\u{1F389}\u{1F389}\u{1F389}", 2)).toBe("\u{1F389}\u{1F389}");
  });

  it("whitelists the theme", () => {
    expect(cleanTheme("love")).toBe(WISH_DEFAULTS.theme);
    expect(cleanTheme("chilli")).toBe("chilli");
    expect(cleanTheme(undefined)).toBe(WISH_DEFAULTS.theme);
    expect(WISH_THEMES).toContain(cleanTheme("cream"));
  });

  it("falls back to the defaults when a param is missing or blank", () => {
    expect(parseWish({})).toEqual(WISH_DEFAULTS);
    expect(parseWish({ to: "   ", from: "<>" })).toEqual(WISH_DEFAULTS);
    expect(parseWish({ to: ["Rita", "ignored"] }).to).toBe("Rita");
    expect(parseWish({ message: "a".repeat(999) }).message).toHaveLength(WISH_LIMITS.message);
  });

  it("opens and closes with the theme window, and nothing else", () => {
    expect(wishPageOpen(Date.parse("2026-12-25T23:59:59+05:45"))).toBe(false);
    expect(wishPageOpen(Date.parse("2026-12-26T00:00:00+05:45"))).toBe(true);
    expect(wishPageOpen(Date.parse("2027-01-03T23:59:59+05:45"))).toBe(true);
    expect(wishPageOpen(Date.parse("2027-01-04T00:00:00+05:45"))).toBe(false);
  });
});

describe("wish route stays server-side and self-contained", () => {
  const page = readFileSync("src/app/newyear2027/wish/page.tsx", "utf8");
  const og = readFileSync("src/app/newyear2027/wish/og/route.tsx", "utf8");

  it("has no client component and no database", () => {
    expect(page).not.toContain('"use client"');
    expect(page).not.toContain("@/lib/server/");
    expect(page).not.toContain("cookies(");
  });
  it("serves the preview at the shape WhatsApp shows", () => {
    expect(og).toContain("width: 1200");
    expect(og).toContain("height: 630");
    expect(og).toContain("cache-control");
  });
});
