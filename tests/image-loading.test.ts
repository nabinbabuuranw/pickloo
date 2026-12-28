import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { MOTION } from "@/lib/motion";
import { BLUR_DATA } from "@/lib/blur-map";

describe("YouTube-style image loading", () => {
  it("shimmer token is 1.4s", () => {
    expect(MOTION.skeletonShimmerDurationS).toBe(1.4);
  });

  it("blur map covers every public pickloo photo with webp data URLs", () => {
    const files = readdirSync("public/images/pickloo").filter((f) =>
      /\.(jpe?g|png|webp|avif)$/i.test(f),
    );
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(BLUR_DATA[`/images/pickloo/${f}`]).toMatch(/^data:image\/webp;base64,/);
    }
  });

  it("no surface imports next/image directly except FadeImage", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
      );
    const offenders = walk("src")
      .filter((f) => f.endsWith(".tsx") && !f.endsWith("motion/fade-image.tsx"))
      .filter((f) => readFileSync(f, "utf8").includes('from "next/image"'));
    expect(offenders).toEqual([]);
  });

  it("skeleton CSS is transform-only with flat reduced-motion fallback", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toContain("@keyframes pickloo-shimmer");
    expect(css).toContain("var(--shimmer-duration, 1.4s)");
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ .shimmer::after \{ display: none/);
  });
});
