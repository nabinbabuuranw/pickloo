import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("homepage grid stagger (2026-12-29)", () => {
  const page = readFileSync("src/app/page.tsx", "utf8");

  it("staggers pinned offers and categories with equal-height cards", () => {
    expect(page).toContain('<ScrollStagger className="mt-6 grid gap-5 md:grid-cols-3">');
    expect(page).toContain('<ScrollStaggerItem key={offer.id} className="h-full">');
    expect(page).toContain('className="cine-card h-full bg-white rounded-[2rem] border border-line shadow-card p-6"');
    expect(page).toContain('<ScrollStagger className="mt-6 grid gap-5 md:grid-cols-2">');
    expect(page).toContain('<ScrollStaggerItem key={category.slug} className="h-full">');
    expect(page).toContain('className="cine-card h-full bg-white rounded-[2rem]');
  });

  it("directional left/right only on the genuine lg two-column row", () => {
    expect(page).toContain('<ScrollReveal variant="left" className="min-w-0">');
    expect(page).toContain('<ScrollReveal variant="right" index={1} className="min-w-0">');
    const product = readFileSync("src/app/products/[slug]/page.tsx", "utf8");
    expect(product).not.toContain('variant="left"');
    expect(product).not.toContain('variant="right"');
  });
});
