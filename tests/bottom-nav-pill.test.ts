import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (p: string) => readFileSync(p, "utf8");
describe("bottom nav sliding indicator (Option B)", () => {
  it("header uses useSlidingPill with refs and pill", () => {
    const h = read("src/components/header.tsx");
    expect(h).toContain("useSlidingPill(navActiveIndex");
    expect(h).toContain("navPill.pill");
    expect(h).toContain("navPill.setItemRef(itemIndex)");
    expect(h).toContain("navPill.containerRef");
  });
  it("guard hidden in hook; reduced motion instant", () => {
    const s = read("src/components/motion/sliding-pill.tsx");
    expect(s).toContain("el.offsetWidth === 0");
    expect(s).toContain("setRect(null)");
    expect(s).toContain("useReducedMotion");
    expect(s).toContain("{ duration: 0 }");
  });
  it("no weight swap; color delayed; pill carries background", () => {
    const h = read("src/components/header.tsx");
    expect(h).not.toContain('active ? "font-extrabold"');
    const css = read("src/app/globals.css");
    expect(css).toContain("transition: color 200ms ease 120ms");
    expect(css).not.toContain('.pk-nav a[aria-current="page"] { background:');
  });
});
