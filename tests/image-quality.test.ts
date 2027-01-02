import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
describe("image quality", () => {
  it("FadeImage defaults to quality 90 (hero/product/gallery)", () => {
    const s = readFileSync("src/components/motion/fade-image.tsx", "utf8");
    expect(s).toContain("quality = 90");
    expect(s).toContain("quality={quality}");
  });
  it("hero is full-res aspect with DPR-aware sizes", () => {
    const s = readFileSync("src/app/page.tsx", "utf8");
    expect(s).toContain("aspect-[4/3] w-full");
    expect(s).toContain('sizes="(max-width: 1024px) 92vw, 512px"');
  });
});
