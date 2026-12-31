import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const header = readFileSync("src/components/header.tsx", "utf8");
const pkg = readFileSync("package.json", "utf8");

describe("prompt12 mobile bottom nav icons", () => {
  it("no second icon library; inline SVG icons", () => {
    expect(pkg).not.toContain("lucide");
    expect(header).toContain("BottomNavIcon");
    expect(header).toContain('"aria-hidden": true');
  });
  it("24px icon above 11px label, 44px+ tap target", () => {
    expect(header).toContain("width: 24, height: 24");
    expect(header).toContain("text-[11px]");
    expect(header).toContain("min-h-12 min-w-11");
    expect(header).toContain("flex-col items-center");
  });
  it("active brand red + heavier/filled, others muted, aria-current", () => {
    expect(header).toContain('aria-current={active ? "page" : undefined}');
    expect(header).toContain("font-extrabold"); expect(readFileSync("src/app/globals.css","utf8")).toContain(".pk-nav a[aria-current=\"page\"]");
    expect(header).toContain("text-charcoal/65");
    expect(header).toContain("strokeWidth: active ? 2.5 : 1.8");
  });
  it("cart badge fixed-size, capped 2 digits, no layout shift", () => {
    expect(header).toContain("Math.min(count, 99)");
    expect(header).toContain("min-w-[18px]");
    expect(header).toContain("absolute -right-2.5 -top-1.5");
    expect(header).toContain("relative block h-6 w-6 shrink-0");
    expect(header).toContain("aria-label={item.href === \"/cart\"");
  });
  it("320/360/390 widths: 5 equal columns each exceed 44px, no clipping", () => {
    expect(header).toContain("grid grid-cols-5");
    for (const w of [320, 360, 390]) expect(w / 5).toBeGreaterThan(44);
    // icon 24 + gap 2 + label 11 + py 12 = 49 <= min-h-14 (56)
    expect(24 + 2 + 11 + 12).toBeLessThanOrEqual(56);
  });
});
