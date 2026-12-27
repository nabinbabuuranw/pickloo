import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { storefrontStockLabel } from "@/lib/stock";
const read = (p: string) => readFileSync(p, "utf8");
describe("audit P1 fixes", () => {
  it("in-stock badge healthy, unknown null", () => {
    expect(storefrontStockLabel(50)).toBe("In stock");
    expect(storefrontStockLabel(null)).toBe("Availability to confirm");
  });
  it("tabs read real product data", () => {
    const s = read("src/components/product-tabs.tsx");
    expect(s).toContain("foodInfoRows(product)");
    expect(s).toContain("product.sku");
    expect(s).not.toContain("To confirm with owner");
  });
  it("quick view cannot overflow", () => {
    const s = read("src/components/quick-view.tsx");
    expect(s).toContain("min-w-0 max-w-2xl");
    expect(s).toContain("sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]");
    expect(s).toContain("flex flex-wrap items-center gap-2");
  });
  it("search/collection use DB catalogue", () => {
    expect(read("src/app/search/page.tsx")).toContain("getCatalogue()");
    expect(read("src/components/collection-page.tsx")).toContain("getCatalogue()");
  });
  it("env example payment names match code", () => {
    const s = read(".env.example");
    for (const n of ["ESEWA_SECRET=","KHALTI_PUBLIC_KEY=","FONEPAY_SECRET=","ESEWA_ENV=","FONEPAY_USERNAME="])
      expect(s).toContain(n);
    expect(s).not.toContain("ESEWA_SECRET_KEY");
  });
  it("migration sync covers runtime tables", () => {
    const s = read("migrations/0003_runtime_schema_sync.sql");
    for (const t of ["payment_attempts","delivery_areas","email_attempts","return_requests"])
      expect(s).toContain(t);
    expect((s.match(/CREATE TABLE/g) ?? []).length).toBe(36);
  });
  it("payment status requires ownership, images narrowed, email by method", () => {
    expect(read("src/app/api/payments/status/route.ts")).toContain("normaliseNepalMobile");
    expect(read("next.config.ts")).not.toContain('hostname: "**"');
    expect(read("src/lib/server/notifications.ts")).toContain("methodLabel");
  });
  it("compare-at stays unrendered per owner order", () => {
    expect(read("src/components/product-card.tsx")).not.toContain("originalPricePaisa");
  });
});
