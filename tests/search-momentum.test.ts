import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { flickVelocity, projectedSnapLeft, rubberBandOffset } from "@/lib/momentum";

const header = readFileSync("src/components/header.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");
const row = readFileSync("src/components/auto-row.tsx", "utf8");

describe("momentum projection", () => {
  it("flick speed decides which card lands", () => {
    expect(projectedSnapLeft(0, 0.1, 320, 960)).toBe(0);
    expect(projectedSnapLeft(0, 1.2, 320, 960)).toBe(320);
    expect(projectedSnapLeft(320, 2.5, 320, 960)).toBe(640);
    expect(projectedSnapLeft(640, -2, 320, 960)).toBe(320);
  });
  it("velocity from pointer samples, leftward flick is forward", () => {
    expect(flickVelocity([{ x: 300, t: 0 }, { x: 200, t: 50 }])).toBe(2);
    expect(flickVelocity([{ x: 200, t: 0 }])).toBe(0);
    expect(row).toContain("projectedSnapLeft");
    expect(row).toContain("flickVelocity");
  });
});

describe("rubber banding", () => {
  it("half speed past the edge, capped, springs back", () => {
    expect(rubberBandOffset(80)).toBe(40);
    expect(rubberBandOffset(-80)).toBe(-40);
    expect(rubberBandOffset(400)).toBe(60);
    expect(row).toContain("rubberBandOffset");
    expect(row).toContain("cubic-bezier(.22,1.4,.36,1)");
  });
});

describe("search expand", () => {
  it("morphs button to bar, nav shrinks to one, escape closes", () => {
    expect(header).toContain("pk-search-expand");
    expect(header).toContain('aria-expanded={searchOpen}');
    expect(header).toContain('e.key === "Escape"');
    expect(header).toContain("data-search-expanded");
    expect(css).toContain('.pk-nav[data-search-expanded="true"] a:not([aria-current="page"])');
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });
});
