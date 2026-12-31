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

  it("route skeletons exist for shop/product/categories/admin/root and the content routes", () => {
    for (const p of [
      "src/app/loading.tsx",
      "src/app/(clerk)/admin/loading.tsx",
      "src/app/shop/loading.tsx",
      "src/app/products/[slug]/loading.tsx",
      "src/app/categories/loading.tsx",
      "src/app/faq/loading.tsx",
      "src/app/about/loading.tsx",
      "src/app/contact/loading.tsx",
      "src/app/privacy/loading.tsx",
      "src/app/terms/loading.tsx",
      "src/app/returns/loading.tsx",
      "src/app/shipping/loading.tsx",
      "src/app/best-sellers/loading.tsx",
      "src/app/new-arrivals/loading.tsx",
      "src/app/offers/loading.tsx",
      "src/app/search/loading.tsx",
      "src/app/delivery/loading.tsx",
    ]) expect(existsSync(p), p).toBe(true);
    for (const p of ["cart", "checkout", "track-order"]) {
      expect(readFileSync(`src/app/${p}/loading.tsx`, "utf8")).toContain("return null");
    }
    expect(readFileSync("src/app/(clerk)/account/loading.tsx", "utf8")).toContain("return null");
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

describe("exact card skeleton + 200ms crossfade", () => {
  it("skeleton mirrors ProductCard geometry rows", () => {
    const sk = readFileSync("src/components/skeleton.tsx", "utf8");
    const card = readFileSync("src/components/product-card.tsx", "utf8");
    for (const cls of ["rounded-[1.75rem]", "p-4", "aspect-[4/3]", "rounded-2xl"]) {
      expect(sk).toContain(cls); expect(card).toContain(cls);
    }
    // eyebrow/title/subtitle/price line-height rows + both button rows
    for (const row of ["mt-5 flex h-4", "mt-1 flex h-7", "flex h-5", "mt-2 flex h-7", "mt-4 flex items-center gap-2", "mt-2 grid grid-cols-2 gap-2", "h-11 w-[7.5rem]"]) {
      expect(sk).toContain(row);
    }
    expect(sk).toContain("data-skeleton-product-card");
  });
  it("crossfade is 200ms opacity only, reduced-motion instant, content not gated", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toContain("@keyframes pickloo-skeleton-crossfade { from { opacity: 0; } to { opacity: 1; } }");
    expect(css).toContain(".skeleton-crossfade { animation: pickloo-skeleton-crossfade 200ms ease-out both; }");
    expect(css).toContain("@media (prefers-reduced-motion: reduce) { .skeleton-crossfade { animation: none; } }");
    const shop = readFileSync("src/components/shop-browser.tsx", "utf8");
    expect(shop).toContain('className="skeleton-crossfade"><motion.div key={commitKey}');
    const fade = readFileSync("src/components/motion/fade-image.tsx", "utf8");
    expect(fade).toContain("skeletonGone");
    expect(fade).toContain("opacity: loaded ? 0 : 1");
  });
});

describe("shaped skeletons for cart and orders", () => {
  const sk = readFileSync("src/components/skeleton.tsx", "utf8");
  it("cart line copies the real cart line's box model", () => {
    const cart = readFileSync("src/app/cart/page.tsx", "utf8");
    for (const cls of ["rounded-[1.75rem]", "p-4 flex gap-4 items-center", "aspect-[4/3] w-24"]) {
      expect(sk).toContain(cls);
      expect(cart).toContain(cls);
    }
    expect(cart).toContain("<SkeletonCart />");
    expect(cart).not.toContain("SkeletonTable");
    expect(cart).toContain("useDelayedFlag(!hydrated, 150, 300)");
  });
  it("order rows copy OrderRow's box model", () => {
    const row = readFileSync("src/components/order-ui.tsx", "utf8");
    for (const cls of ["rounded-2xl px-5 py-4", "flex flex-wrap gap-3 items-center justify-between"]) {
      expect(sk).toContain(cls);
      expect(row).toContain(cls);
    }
    const orders = readFileSync("src/app/(clerk)/account/orders/page.tsx", "utf8");
    expect(orders).toContain("<SkeletonOrderList />");
    expect(orders).toContain("useDelayedFlag(orders === null && !error, 150, 300)");
    // error branch stays before the skeleton: never skeleton over a failure
    expect(orders.indexOf("{error ?")).toBeLessThan(orders.indexOf(": showSkeleton ? <SkeletonOrderList />"));
  });
  it("gate holds 150ms and delayed flag minimum actually holds", () => {
    const gate = readFileSync("src/components/skeleton-gate.tsx", "utf8");
    expect(gate).toContain("delayMs = 150");
    expect(gate).toContain('transition: "opacity 200ms ease-out"');
    const delayed = readFileSync("src/components/delayed-skeleton.tsx", "utf8");
    expect(delayed).toContain("minVisibleMs = 0");
    expect(delayed).toContain("return show;");
    expect(delayed).not.toContain("return active && show;");
    for (const r of ["faq","privacy","search","delivery"]) {
      expect(readFileSync(`src/app/${r}/loading.tsx`, "utf8")).toContain("<SkeletonGate>");
    }
  });
});
