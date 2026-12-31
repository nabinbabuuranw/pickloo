import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("tapped photo morphs into the big photo", () => {
  it("no config flag needed: Next 16 view transitions work unconfigured", () => {
    expect(read("next.config.ts")).not.toContain("viewTransition");
  });

  it("name is assigned at tap time to one photo only, never statically duplicated", () => {
    const helper = read("src/components/motion/product-morph.ts");
    expect(helper).toContain("MORPH_EVENT");
    expect(helper).toContain("prefers-reduced-motion: reduce");
    const photo = read("src/components/motion/morph-photo.tsx");
    expect(photo).toContain("flushSync(() => setActive(mine))");
    expect(photo).toContain('share="product-morph"');
    expect(photo).toContain('default="none"');
    const link = read("src/components/motion/morph-link.tsx");
    expect(link).toContain("router.push(String(href))");
    const card = read("src/components/product-card.tsx");
    expect(card).toContain("<MorphPhoto slug={product.slug}");
    expect(card).toContain("<MorphLink slug={product.slug}");
    expect(card).not.toContain("sharedImageTransition");
    expect(card).not.toContain("<ViewTransition");
  });

  it("every card surface carries the marker; gallery carries the name + share class", () => {
    for (const f of [
      "src/app/page.tsx",
      "src/app/(clerk)/account/wishlist/page.tsx",
      "src/components/quick-view.tsx",
      "src/components/product-gallery.tsx",
    ]) {
      expect(read(f), f).toMatch(/MorphPhoto|data-morph-photo/);
    }
    const gallery = read("src/components/product-gallery.tsx");
    expect(gallery).toContain('share="product-morph"');
    expect(gallery).toContain("priority={i === 0}");
    const css = read("src/app/globals.css");
    expect(css).toContain("::view-transition-group(.product-morph)");
    expect(css).toContain("animation: none !important");
  });
});
