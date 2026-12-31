import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (p: string) => readFileSync(p, "utf8");
describe("design polish v2", () => {
  it("hero trust row, underline, price chips; no fake proof", () => {
    const page = read("src/app/page.tsx");
    for (const k of ["pk-trust", "pk-underline", "pk-chip", "formatNpr(p.pricePaisa)"]) expect(page).toContain(k);
    expect(page).not.toMatch(/★|4\.\d\/5|testimonial/i);
  });
  it("floating bottom nav with non-colour active cue + reduced motion", () => {
    const css = read("src/app/globals.css"), header = read("src/components/header.tsx");
    for (const k of [".pk-nav", 'a[aria-current="page"]::after', ".pk-badge-float", "prefers-reduced-motion"]) expect(css).toContain(k);
    expect(header).toContain("pk-nav fixed inset-x-2");
    expect(header).toContain('aria-current={active ? "page" : undefined}');
  });
});
