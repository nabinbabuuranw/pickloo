import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync("src/components/new-year-wish.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

describe("New Year wish toast", () => {
  it("keys on the device, not on an IP", () => {
    expect(src).toContain('"pickloo-ny2027-wish"');
    expect(src).not.toContain("x-forwarded-for");
    expect(src).not.toContain("fetch(");
  });
  it("never locks the page", () => {
    expect(src).not.toContain("body.style.overflow");
    expect(src).not.toContain("aria-modal");
    expect(src).not.toContain("autoFocus");
  });
  it("runs once and stays inside the corner", () => {
    expect(src).toContain("AUTO_DISMISS_MS = 8000");
    expect(css).toContain("html[data-ny-dismissed=\"1\"] [data-new-year-bar]");
    expect(css).toContain("[data-new-year-wish]");
    expect(css).toContain("right: 5.5rem;");
    expect((css.match(/@keyframes ny-/g) || []).length).toBe(4);
  });
});
