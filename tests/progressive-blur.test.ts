import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const header = readFileSync("src/components/header.tsx", "utf8");

describe("progressive blur header", () => {
  it("layers 2.5/5/10/20px masked toward the top edge", () => {
    expect(header).toContain("pk-progressive-blur");
    for (const px of ["blur(2.5px)", "blur(5px)", "blur(10px)", "blur(20px)"])
      expect(css).toContain(px);
    expect(css).toContain("mask-image: linear-gradient(to top");
    expect(css).toContain("pointer-events: none");
  });
  it("falls back under reduced motion/transparency and fewer layers on mobile", () => {
    expect(css).toContain("prefers-reduced-transparency: reduce");
    expect(css).toContain("@media (max-width: 640px)");
  });
});
