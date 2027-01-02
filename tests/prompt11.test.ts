import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DB_POOL_CONFIG, isTransientDbError, withDbRetry } from "@/lib/server/db";
import { missingPublishFacts, publishGateError } from "@/lib/publish-gate";
import { ownerEmailConfigured } from "@/lib/server/notifications";

const read = (f: string) => readFileSync(f, "utf8");

describe("prompt11 db pool", () => {
  it("one small pool with timeouts", () => {
    expect(DB_POOL_CONFIG.max).toBe(3);
    expect(DB_POOL_CONFIG.connectionTimeoutMillis).toBeGreaterThan(0);
    expect(DB_POOL_CONFIG.idleTimeoutMillis).toBeGreaterThan(0);
    expect(read("src/lib/server/db.ts")).toContain("pool = new Pool");
  });
  it("retries transient errors once, never SQL errors", async () => {
    let n = 0;
    await expect(withDbRetry(async () => {
      n++;
      if (n === 1) throw Object.assign(new Error("reset"), { code: "ECONNRESET" });
      return "ok";
    })).resolves.toBe("ok");
    let m = 0;
    await expect(withDbRetry(async () => {
      m++;
      throw Object.assign(new Error("syntax"), { code: "42601" });
    })).rejects.toThrow("syntax");
    expect(m).toBe(1);
    expect(isTransientDbError(new Error("timeout expired"))).toBe(true);
  });
  it("health and shop share the pool path; checkout refuses when DB down", () => {
    expect(read("src/app/api/health/route.ts")).toContain("pingCatalogue");
    // Probe uses queryRaw (no schema bootstrap — cold-start flap fix).
    expect(read("src/lib/server/catalogue.ts")).toContain('queryRaw("SELECT slug FROM products LIMIT 1")');
    const orders = read("src/app/api/orders/route.ts");
    expect(orders).toContain("pingCatalogue()");
    expect(orders).toContain("503");
    expect(orders).toContain("No order was placed");
    const checkout = read("src/app/checkout/page.tsx");
    expect(checkout).toContain("backend.dbDegraded");
    expect(checkout).toContain("whatsappHref");
    expect(read("src/app/shop/page.tsx")).toContain("whatsappHref");
  });
});

describe("prompt11 email logging + launch blocker", () => {
  it("attempts logged without secrets; blocker in readiness", () => {
    const n = read("src/lib/server/notifications.ts");
    expect(n).toContain("email_attempts");
    expect(n).toContain("logEmailAttempt");
    expect(read("src/lib/server/readiness.ts")).toContain("Owner new-order email notification");
    expect(ownerEmailConfigured({})).toBe(false);
  });
});

describe("prompt11 publish gate", () => {
  const full = { stock: 5, ingredients: "i", allergens: "a", netWeight: "250g", shelfLife: "6m", storage: "cool", foodLicence: "L1" };
  it("missing facts listed; complete passes; stock 0 counts as counted", () => {
    expect(missingPublishFacts({})).toHaveLength(7);
    expect(publishGateError(full)).toBe("");
    expect(publishGateError({ ...full, stock: 0 })).toBe("");
    expect(publishGateError({ ...full, foodLicence: " " })).toContain("food licence");
  });
  it("gate applies to create-active and inactive->active only", () => {
    const a = read("src/lib/server/admin-resources.ts");
    // New products are drafts by default; only explicit publish gates.
    expect(a).toContain("const isActive = d.isActive ?? false;");
    expect(a).toContain("(!beforeProduct.is_active || beforeProduct.archived_at)");
    expect(a).toContain("throw new AdminResourceError(gate, 400)");
  });
});

describe("prompt11 placeholder copy + hero contrast", () => {
  it("no shopper placeholder phrases", () => {
    const files = ["src/app/contact/page.tsx", "src/app/categories/page.tsx",
      "src/app/new-arrivals/page.tsx", "src/components/product-reviews.tsx",
      "src/components/product-tabs.tsx", "src/lib/faqs.ts", "src/app/checkout/page.tsx"];
    for (const f of files) {
      const t = read(f);
      expect(t, f).not.toMatch(/coming soon|will be confirmed at launch|pending owner|not open yet|No verified reviews yet/);
    }
  });
  it("hero Shop the Jars white on primary-dark is WCAG AA (>=4.5)", () => {
    const css = read("src/app/globals.css");
    const hex = css.match(/--color-primary-dark:\s*#([0-9a-f]{6})/i)![1];
    const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    expect(1.05 / (lum + 0.05)).toBeGreaterThanOrEqual(4.5);
    expect(read("src/app/page.tsx")).toContain("bg-primary-dark text-white");
  });
});
