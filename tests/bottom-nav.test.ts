import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const header = readFileSync("src/components/header.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");
const footer = readFileSync("src/components/footer.tsx", "utf8");

describe("primary navigation at the bottom", () => {
  it("five core items, categories included, cart badge + safe area kept", () => {
    for (const href of ['"/"', '"/shop"', '"/categories"', '"/cart"', '"/account"'])
      expect(header).toContain(`href: ${href}`);
    expect(header).toContain("bottom-[calc(0.5rem+env(safe-area-inset-bottom))]");
    expect(header).toContain("Math.min(count, 99)");
    expect(header).toContain('aria-label="Primary"');
  });
  it("no duplicate top nav row or hamburger menu", () => {
    expect(header).not.toContain("Toggle navigation menu");
    expect(header).not.toContain("menuOpen");
    expect(header).not.toContain('aria-label="Mobile"');
  });
  it("nav sits outside <header> so backdrop-filter cannot trap it at the top", () => {
    expect(header.indexOf("</header>")).toBeLessThan(header.indexOf('aria-label="Primary"'));
  });
  it("desktop floating pill, hidden over admin/checkout work surfaces", () => {
    expect(header).toContain("lg:rounded-full");
    expect(header).toContain("lg:-translate-x-1/2");
    expect(header).toContain("NO_DESKTOP_PILL");
    expect(header).toContain('"/admin"');
    expect(header).toContain('"/checkout"');
  });
  it("cart sheet still hides the nav; footer clears the fixed bar", () => {
    expect(css).toContain('nav[aria-label="Primary"]');
    expect(footer).toContain("pb-[calc(5.5rem+env(safe-area-inset-bottom))]");
  });
});
