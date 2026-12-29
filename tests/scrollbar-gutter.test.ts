import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("scrollbar gutter pale strips (2026-12-29)", () => {
  it("hides the scrollbar globally, no overflow/gutter/layout workaround", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toContain("scrollbar-width: none;");
    expect(css).toContain("html::-webkit-scrollbar");
    expect(css).not.toContain("scrollbar-gutter");
    // Body background (the cream canvas colour) stays as designed.
    expect(css).toContain("background-color: var(--color-warm);");
  });
});
