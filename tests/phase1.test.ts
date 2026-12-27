import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolveSiteUrl, PRODUCTION_SITE_URL } from "@/lib/site";
import {
  DELIVERY_CONFIG, deliveryConfigured, deliveryFeePaisa, servedDistricts,
  type DeliveryConfig,
} from "@/lib/delivery";
import { couponLimitError, COUPONS } from "@/lib/server/pricing";
import { foodInfoRows, PRODUCTS } from "@/lib/products";
import { ownerEmailConfigured } from "@/lib/server/notifications";

describe("site URL (never localhost in production)", () => {
  it("falls back to live domain when unset/invalid/localhost in prod", () => {
    expect(resolveSiteUrl(undefined, "production")).toBe(PRODUCTION_SITE_URL);
    expect(resolveSiteUrl("not a url", "production")).toBe(PRODUCTION_SITE_URL);
    expect(resolveSiteUrl("http://localhost:3000", "production")).toBe(PRODUCTION_SITE_URL);
  });
  it("honours a real custom domain and trims trailing slash", () => {
    expect(resolveSiteUrl("https://pickloo.com.np/", "production"))
      .toBe("https://pickloo.com.np");
  });
  it("keeps localhost for local development", () => {
    expect(resolveSiteUrl(undefined, "development")).toBe("http://localhost:3000");
    expect(resolveSiteUrl("http://localhost:3000", "development"))
      .toBe("http://localhost:3000");
  });
});

describe("delivery zones config (honest pending state)", () => {
  it("ships with no invented zones/fees", () => {
    expect(DELIVERY_CONFIG.zones).toEqual([]);
    expect(deliveryConfigured()).toBe(false);
    expect(servedDistricts()).toEqual([]);
    expect(deliveryFeePaisa("Sunsari", 100000)).toBeNull();
  });
  it("computes zone fee and free threshold when configured", () => {
    const config: DeliveryConfig = {
      zones: [{ district: "Sunsari", feePaisa: 10000, freeAbovePaisa: 150000, dispatchDays: 2 }],
      freeAbovePaisa: null, dispatchDays: null,
    };
    expect(deliveryConfigured(config)).toBe(true);
    expect(servedDistricts(config)).toEqual(["Sunsari"]);
    expect(deliveryFeePaisa("sunsari", 95000, config)).toBe(10000);
    expect(deliveryFeePaisa("Sunsari", 150000, config)).toBe(0);
    expect(deliveryFeePaisa("Kathmandu", 95000, config)).toBeNull();
  });
});

describe("coupon usage limits", () => {
  it("no hardcoded/seeded coupon remains", () => {
    expect(COUPONS).toEqual([]);
  });
  it("enforces total limit", () => {
    expect(couponLimitError({ usageLimit: 5, totalUsed: 5, customerUsed: 0 }))
      .toMatch(/usage limit/);
    expect(couponLimitError({ usageLimit: 5, totalUsed: 4, customerUsed: 0 })).toBe("");
  });
  it("enforces per-customer limit", () => {
    expect(couponLimitError({ perCustomerLimit: 1, totalUsed: 0, customerUsed: 1 }))
      .toMatch(/maximum/);
    expect(couponLimitError({ perCustomerLimit: 2, totalUsed: 0, customerUsed: 1 })).toBe("");
  });
  it("null limits are unlimited", () => {
    expect(couponLimitError({ usageLimit: null, perCustomerLimit: null, totalUsed: 999, customerUsed: 999 })).toBe("");
  });
});

describe("product food info (unknown = Not provided)", () => {
  it("empty food info renders Not provided rows", () => {
    const rows = foodInfoRows(PRODUCTS[0]);
    expect(rows).toHaveLength(6);
    expect(rows.every((r) => r.value === "Not provided")).toBe(true);
  });
  it("filled fields render trimmed, unknowns Not provided, in order", () => {
    const rows = foodInfoRows({
      ...PRODUCTS[0],
      food: { allergens: "Chicken", ingredients: " Chicken, spices ", foodLicence: "LIC-1" },
    });
    expect(rows).toEqual([
      { label: "Ingredients", value: "Chicken, spices" },
      { label: "Allergens", value: "Chicken" },
      { label: "Net weight", value: "Not provided" },
      { label: "Shelf life", value: "Not provided" },
      { label: "Storage", value: "Not provided" },
      { label: "Food licence", value: "LIC-1" },
    ]);
  });
});

describe("owner email notification config", () => {
  it("requires all three Resend env vars", () => {
    expect(ownerEmailConfigured({})).toBe(false);
    expect(ownerEmailConfigured({ RESEND_API_KEY: "x" })).toBe(false);
    expect(ownerEmailConfigured({
      RESEND_API_KEY: "x", ORDER_NOTIFICATION_EMAIL: "a@b.c",
      ORDER_NOTIFICATION_FROM: "orders@pickloo.example",
    })).toBe(true);
  });
});

describe("hero headline fits 360/390px (CSS clamp math)", () => {
  it("clamp(2.6rem,13.5vw,4.5rem) keeps 'Reimagined.' inside content width", () => {
    const page = readFileSync("src/app/page.tsx", "utf8");
    expect(page).toContain("text-[clamp(2.6rem,13.5vw,4.5rem)]");
    // Bold display word ~11 chars at ~0.55em average advance.
    for (const viewport of [360, 390]) {
      const fontPx = Math.min(Math.max(2.6 * 16, 0.135 * viewport), 4.5 * 16);
      const wordPx = 11 * 0.55 * fontPx;
      const contentPx = viewport - 32; // px-4 padding
      expect(wordPx).toBeLessThan(contentPx);
    }
  });
  it("no struck-through was-prices or save badges on storefront", () => {
    for (const file of [
      "src/app/page.tsx", "src/components/product-card.tsx",
      "src/components/quick-view.tsx", "src/components/product-gallery.tsx",
      "src/app/products/[slug]/page.tsx", "src/app/cart/page.tsx",
      "src/app/checkout/page.tsx",
    ]) {
      const src = readFileSync(file, "utf8");
      expect(src, file).not.toMatch(/line-through|You save|Savings vs/);
    }
  });
});
