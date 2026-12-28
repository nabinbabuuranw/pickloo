import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );

describe("page-level skeletons", () => {
  it("no visible Loading… text or spinners in panels (sr-only allowed)", () => {
    const offenders = walk("src")
      .filter((f) => f.endsWith(".tsx"))
      .filter((f) => {
        const t = readFileSync(f, "utf8");
        return (
          />Loading…</.test(t.replace(/sr-only[^>]*>Loading…</g, "")) ||
          t.includes("animate-spin")
        );
      });
    expect(offenders).toEqual([]);
  });

  it("route skeletons exist for shop/product/categories/admin/root, null for cart/checkout/track/account", () => {
    for (const p of [
      "src/app/loading.tsx",
      "src/app/admin/loading.tsx",
      "src/app/shop/loading.tsx",
      "src/app/products/[slug]/loading.tsx",
      "src/app/categories/loading.tsx",
    ]) expect(existsSync(p), p).toBe(true);
    for (const p of ["cart", "checkout", "track-order", "account"]) {
      expect(readFileSync(`src/app/${p}/loading.tsx`, "utf8")).toContain("return null");
    }
  });

  it("shop keeps metadata + degraded banner behind Suspense", () => {
    const t = readFileSync("src/app/shop/page.tsx", "utf8");
    expect(t).toContain("Buy Chicken Pickle Online");
    expect(t).toContain("<Suspense");
    expect(t).toContain("degraded &&");
  });

  it("shimmer base is defined before absolute skeleton variant", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css.indexOf(".shimmer {")).toBeLessThan(css.indexOf(".skeleton {"));
  });
});
