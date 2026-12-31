import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");
describe("Part A leftovers", () => {
  it("admin banner + waiting count", () => {
    expect(read("src/lib/server/orders.ts")).toContain("ordersNeedingAction");
    expect(read("src/app/(clerk)/admin/layout.tsx")).toContain("waiting to be confirmed");
  });
  it("honest gateway + stock empty + eager first card", () => {
    expect(read("src/app/checkout/page.tsx")).toContain("Not available yet");
    expect(read("src/app/checkout/page.tsx")).not.toContain('"Coming soon"');
    expect(read("src/components/shop-browser.tsx")).toContain("Stock is not confirmed yet");
    expect(read("src/components/shop-browser.tsx")).toContain("eagerImage={i === 0}");
    expect(read("src/components/product-card.tsx").match(/priority=\{eagerImage\}/g)).toHaveLength(1) // one image call site serves every card now;
  });
  it("migration keeps stock nullable", () => {
    const m = read("migrations/0006_owner_access.sql");
    expect(m).toContain("products_stock_non_negative");
    expect(m).not.toContain("SET DEFAULT");
  });
});
