import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { isSortId, SORT_IDS } from "@/lib/shop-sort";

/**
 * PROMPT 9 pins. Root cause was the server shop page calling
 * isSortId() exported from the "use client" shop-browser module
 * (25 runtime errors on /shop). Sort validation now lives in the
 * framework-free @/lib/shop-sort, and a catalogue DB failure must
 * degrade the shop page (banner + retry + contact), never throw
 * into the error boundary.
 */

const root = path.resolve(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");

describe("isSortId boundary", () => {
  it("validates sort ids from the shared lib", () => {
    for (const id of SORT_IDS) expect(isSortId(id)).toBe(true);
    expect(isSortId("bogus")).toBe(false);
    expect(isSortId(undefined)).toBe(false);
  });
  it("shop page imports isSortId from lib, not the client component", () => {
    const page = read("src/app/shop/page.tsx");
    expect(page).toContain('from "@/lib/shop-sort"');
    expect(page).not.toMatch(/isSortId[^;]*shop-browser/);
    const browser = read("src/components/shop-browser.tsx");
    expect(browser).not.toContain("export function isSortId");
  });
  it("shop page renders a degraded banner with retry + contact", () => {
    const page = read("src/app/shop/page.tsx");
    expect(page).toContain("having trouble loading products");
    expect(page).toContain("Retry");
    expect(page).toContain("SITE.phoneHref");
    expect(page).toContain("SITE.email");
  });
  it("health pings the catalogue path the shop uses", () => {
    const health = read("src/app/api/health/route.ts");
    expect(health).toContain("pingCatalogue");
    expect(health).not.toContain("pingDatabase");
  });
});

describe("catalogue failure degrades, never throws", () => {
  it("returns degraded fallback + correlationId when DB query throws", async () => {
    vi.resetModules();
    vi.stubEnv("DATABASE_URL", "postgres://invalid:invalid@127.0.0.1:1/nope");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { getCatalogue, catalogueHealth } =
      await import("@/lib/server/catalogue");
    const result = await getCatalogue();
    expect(result.degraded).toBe(true);
    expect(result.fromDb).toBe(false);
    expect(result.products.length).toBeGreaterThan(0);
    expect(result.correlationId).toMatch(/^cat-/);
    expect(catalogueHealth().degraded).toBe(true);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  }, 20000);
});
