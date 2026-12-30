import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");
describe("prompt14 payment logos", () => {
  const checkout = read("src/app/checkout/page.tsx");
  it("rows: radio + 24px reserved logo height + name, large tap target, left aligned", () => {
    expect(checkout).toContain("min-h-14");
    expect(checkout).toContain("h-6 shrink-0");
    expect(checkout).toContain("text-left");
    expect(checkout).toContain('aria-hidden="true"');
  });
  it("unconfigured gateways greyscale 60% + coming soon + disabled", () => {
    expect(checkout).toContain("opacity-60 grayscale");
    expect(checkout).toContain("Not available yet");
    expect(checkout).toContain("disabled={!available}");
    expect(checkout).toContain("gateways.includes(method.id)");
  });
  it("no fake/redrawn logos: wordmark placeholder only", () => {
    expect(checkout).toContain("wordmark placeholder");
    expect(checkout).not.toContain("/images/payments/");
    expect(existsSync("public/images/payments")).toBe(false);
  });
  it("COD truck icon inline; mobile widths fit (1 col, min-w-0)", () => {
    expect(checkout).toContain("M3 7h11v8H3z");
    expect(checkout).toContain("grid gap-2 sm:grid-cols-2");
    expect(checkout).toContain("min-w-0");
  });
});
