import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { pageMetadata } from "@/lib/seo";
import { PRODUCTS, productAlt } from "@/lib/products";
import { FAQS } from "@/lib/faqs";

const read = (f: string) => readFileSync(f, "utf8");

describe("SEO pass", () => {
  it("pageMetadata gives own canonical and OG", () => {
    const m = pageMetadata({ title: "Shop", description: "d", path: "/shop" });
    expect(m.alternates?.canonical).toBe("/shop");
    expect((m.openGraph as { url?: string })?.url).toContain("/shop");
  });
  it("root layout has no inherited canonical", () => {
    expect(read("src/app/layout.tsx")).not.toContain('canonical: "/"');
    expect(read("src/app/layout.tsx")).toContain("SearchAction");
  });
  it("sitemap is DB-driven without track-order", () => {
    const s = read("src/app/sitemap.ts");
    expect(s).toContain("getCatalogue");
    expect(s).not.toContain("track-order");
    expect(s).toContain("lastModified");
  });
  it("robots disallows private routes", () => {
    const s = read("src/app/robots.ts");
    for (const r of ["/search", "/account", "/track-order", "/api/"]) expect(s).toContain(r);
  });
  it("product descriptions are unique", () => {
    const d = PRODUCTS.map((p) => p.description);
    expect(new Set(d).size).toBe(d.length);
  });
  it("productAlt falls back honestly", () => {
    expect(productAlt({ ...PRODUCTS[0], imageAlt: "" })).toContain("Inaruwa");
  });
  it("FAQ has achar entries, no invented shelf life", () => {
    expect(FAQS.some((f) => f.question.includes("chicken achar"))).toBe(true);
    expect(FAQS.find((f) => f.question.includes("opened jar"))?.answer).toContain("confirmed on the packet");
  });
  it("no fake rating markup", () => {
    expect(read("src/app/products/[slug]/page.tsx")).not.toContain("AggregateRating");
  });
});

import { maxQuantityForStock, planSaleDeduction, planSetStock, UNKNOWN_STOCK_CAP } from "@/lib/stock";
describe("hard stock cap", () => {
  it("unknown stock caps at 10 UI+server", () => {
    expect(UNKNOWN_STOCK_CAP).toBe(10);
    expect(maxQuantityForStock(null)).toBe(10);
    expect(planSaleDeduction(null, 10, "Jar").ok).toBe(true);
    expect(planSaleDeduction(null, 11, "Jar").ok).toBe(false);
  });
  it("set-to absolute, negative rejected", () => {
    expect(planSetStock(null, 40)).toMatchObject({ ok: true, after: 40 });
    expect(planSetStock(5, -1).ok).toBe(false);
  });
  it("409 lines + sweep wired", () => {
    const route = read("src/app/api/orders/route.ts");
    expect(route).toContain("StockLimitError");
    expect(route).toContain("409");
    expect(route).toContain("sweepExpiredPayments");
    expect(read("src/app/api/inventory/route.ts")).toContain("setTo");
  });
});
