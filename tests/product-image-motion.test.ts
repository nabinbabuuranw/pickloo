import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MOTION, VIEWPORT } from "../src/lib/motion";

const read = (p: string) => readFileSync(p, "utf8");

describe("product image motion (2026-12-29)", () => {
  it("gallery: persistent direction-aware layers, 150ms, no blur/AnimatePresence", () => {
    const src = read("src/components/product-gallery.tsx");
    expect(MOTION.crossfadeDurationS).toBe(0.15);
    expect(src).toContain("const [shown, setShown] = useState<number[]>([0])");
    expect(src).toContain("function selectPhoto(i: number)");
    expect(src).toContain("if (i === selected) return;");
    expect(src).toContain("direction * MOTION.pageRisePx");
    expect(src).toContain("motionTransition(MOTION.crossfadeDurationS, reduced)");
    expect(src).toContain("data-product-image={active || undefined}");
    expect(src).toContain("priority={i === 0}");
    expect(src).toContain("}, [product.slug]);");
    expect(src).not.toContain("AnimatePresence");
    expect(src).not.toContain("blur(8px)");
    expect(src).not.toContain("duration: 0.55");
    expect(src).not.toContain("key={current.src}");
  });

  it("card + thumbnails: pointer-gated zoom/lift, no stuck touch hover", () => {
    const card = read("src/components/product-card.tsx");
    // One image call site now serves every card (morph name is set at tap time).
    expect(card.match(/card-image-zoom/g)?.length).toBe(1);
    expect(card).not.toContain("group-hover:scale-[1.07]");
    expect(card).toContain("whileTap={reduced ? undefined : { scale: MOTION.cardTapScale }}");
    const gallery = read("src/components/product-gallery.tsx");
    expect(gallery).toContain("thumb-lift");
    expect(gallery).toContain("active:scale-95");
    expect(gallery).not.toContain("hover:-translate-y-1");
    const css = read("src/app/globals.css");
    expect(css).toContain(".group:hover .card-image-zoom { transform: scale(1.07); }");
    expect(css).toContain(".thumb-lift:hover { transform: translateY(-4px) scale(1.05); }");
    expect(css).toContain("@media (hover: hover) and (pointer: fine)");
  });

  it("VIEWPORT and tokens untouched", () => {
    expect(VIEWPORT).toEqual({ once: true, amount: 0.05, margin: "0px 0px 15% 0px" });
    expect(MOTION.cardImageHoverScale).toBe(1.07);
    expect(MOTION.imageFadeFromOpacity).toBe(0.98);
  });
});
