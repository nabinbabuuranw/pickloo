import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(process.cwd(), "src/app/api");

function routeFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...routeFiles(full));
    else if (name === "route.ts") out.push(full);
  }
  return out;
}

/**
 * Public by design. Adding a file here is a deliberate decision that shows up
 * in a diff, which is the whole point: a new route is guarded unless someone
 * consciously says otherwise.
 */
const PUBLIC = [
  "src/app/api/health/route.ts",
  "src/app/api/products/route.ts",
  "src/app/api/delivery-areas/route.ts",
  "src/app/api/delivery-zones/route.ts",
  "src/app/api/payments/methods/route.ts",
  "src/app/api/payments/[gateway]/return/route.ts",
  "src/app/api/contact/route.ts",
  "src/app/api/newsletter/route.ts",
  "src/app/api/orders/route.ts",
  // Guest checkout coupon preview: public, rate-limited, prices via
  // priceOrder only — creates nothing, reserves nothing.
  "src/app/api/coupons/validate/route.ts",
  "src/app/api/orders/track/route.ts",
  // Checkout funnel counter: public, rate-limited, strict no-PII schema.
  "src/app/api/checkout/events/route.ts",
  "src/app/api/payments/retry/route.ts",
  "src/app/api/payments/status/route.ts",
  "src/app/api/support/guest/route.ts",
  "src/app/api/support/chat/route.ts",
];

const GUARD = /requireAdmin\(|requireSuperAdmin\(|requireModule\(|getSessionUser\(|getActor\(|getOrderByIdAndPhone\(/;
const RATE_LIMIT = /rateLimit\(/;

describe("API surface", () => {
  const files = routeFiles(ROOT).map((f) => relative(process.cwd(), f));

  it("every route is guarded or explicitly public", () => {
    const unguarded = files.filter(
      (f) => !PUBLIC.includes(f) && !GUARD.test(readFileSync(f, "utf8")),
    );
    expect(unguarded).toEqual([]);
  });

  it("every public POST route is rate limited", () => {
    const unlimited = PUBLIC.filter((f) => {
      const src = readFileSync(f, "utf8");
      return /export async function POST/.test(src) && !RATE_LIMIT.test(src);
    });
    expect(unlimited).toEqual([]);
  });

  it("the public list contains no file that has since been deleted", () => {
    const missing = PUBLIC.filter((f) => !files.includes(f));
    expect(missing).toEqual([]);
  });
});
