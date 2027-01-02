import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CHECKOUT_DRAFT_KEY,
  EMPTY_CHECKOUT_DRAFT,
  checkoutDraftErrors,
  checkoutMissingLabels,
  isEmptyCheckoutDraft,
  parseCheckoutDraft,
  type CheckoutDraft,
} from "@/lib/checkout-draft";
import {
  couponSignature,
  parseCouponValidation,
} from "@/lib/coupon-validation";
import { POST } from "@/app/api/coupons/validate/route";

const checkout = readFileSync("src/app/checkout/page.tsx", "utf8");
const cart = readFileSync("src/app/cart/page.tsx", "utf8");
const skeleton = readFileSync("src/components/skeleton.tsx", "utf8");
const route = readFileSync("src/app/api/coupons/validate/route.ts", "utf8");
const hook = readFileSync("src/components/use-coupon-validation.ts", "utf8");

const VALID_DRAFT: CheckoutDraft = {
  ...EMPTY_CHECKOUT_DRAFT,
  fullName: "Test Customer",
  phone: "9812345678",
  province: "Koshi",
  district: "Sunsari",
  municipality: "Inaruwa",
  locality: "Main Road",
  address: "Inaruwa-1, Main Road",
};

describe("checkout draft (pickloo-checkout-draft-v1)", () => {
  it("uses the exact localStorage key", () => {
    expect(CHECKOUT_DRAFT_KEY).toBe("pickloo-checkout-draft-v1");
    expect(checkout).toContain("window.localStorage.getItem(CHECKOUT_DRAFT_KEY)");
    expect(checkout).toContain("window.localStorage.setItem(CHECKOUT_DRAFT_KEY, serializeCheckoutDraft(draft))");
  });

  it("round-trips a saved draft (restore)", () => {
    const saved = { ...VALID_DRAFT, email: "a@example.com", ward: "1", deliveryAreaId: 7 };
    expect(parseCheckoutDraft(JSON.stringify(saved))).toEqual(saved);
  });

  it("corrupt / foreign storage restores as an empty draft", () => {
    expect(parseCheckoutDraft(null)).toEqual(EMPTY_CHECKOUT_DRAFT);
    expect(parseCheckoutDraft("not json")).toEqual(EMPTY_CHECKOUT_DRAFT);
    expect(parseCheckoutDraft("[1,2]")).toEqual(EMPTY_CHECKOUT_DRAFT);
    expect(parseCheckoutDraft('{"fullName":42}').fullName).toBe("");
  });

  it("never restores unrepresentable province / payment / area values", () => {
    const draft = parseCheckoutDraft(JSON.stringify({
      ...VALID_DRAFT, province: "Nowhere", paymentMethod: "bitcoin",
      deliveryAreaId: -3,
    }));
    expect(draft.province).toBe("");
    expect(draft.paymentMethod).toBe("cod");
    expect(draft.deliveryAreaId).toBeNull();
  });

  it("empty draft (default COD alone) is cleared, not saved", () => {
    expect(isEmptyCheckoutDraft(EMPTY_CHECKOUT_DRAFT)).toBe(true);
    expect(isEmptyCheckoutDraft(VALID_DRAFT)).toBe(false);
    expect(checkout).toContain("window.localStorage.removeItem(CHECKOUT_DRAFT_KEY)");
  });

  it("clears the draft on every confirmed-order path (payment, COD, demo)", () => {
    // Definition + 3 success paths; never on an error path.
    expect(checkout.match(/clearCheckoutDraft\(\)/g)).toHaveLength(4);
    const errorBranch = checkout.slice(
      checkout.indexOf("if (!res.ok)"),
      checkout.indexOf("if (data.payment)"),
    );
    expect(errorBranch).not.toContain("clearCheckoutDraft");
  });
});

describe("required + blur validation, missing line", () => {
  it("empty draft lists every required field in form order", () => {
    expect(checkoutMissingLabels(EMPTY_CHECKOUT_DRAFT)).toEqual([
      "Full name", "Mobile number", "Province", "District",
      "Municipality", "Locality / Tole", "Full address",
    ]);
  });

  it("valid draft has nothing missing — a missing delivery area alone never disables submit", () => {
    expect(VALID_DRAFT.deliveryAreaId).toBeNull();
    expect(checkoutMissingLabels(VALID_DRAFT)).toEqual([]);
    expect(checkoutDraftErrors(VALID_DRAFT)).toEqual({});
  });

  it("invalid phone / optional email are reported with the server schema's messages", () => {
    const errors = checkoutDraftErrors({
      ...VALID_DRAFT, phone: "12345", email: "not-an-email",
    });
    expect(errors.phone).toMatch(/valid Nepal mobile/);
    expect(errors.email).toMatch(/valid email/);
    expect(checkoutMissingLabels({ ...VALID_DRAFT, phone: "12345" }))
      .toEqual(["Mobile number"]);
  });

  it("required attributes + blur handlers on the required fields", () => {
    for (const field of ["fullName", "phone", "province", "district",
      "municipality", "locality", "address", "deliveryArea"]) {
      expect(checkout, field).toContain(`onBlur={() => blurField("${field}")}`);
    }
    expect(checkout.match(/ required[ >]/g)?.length).toBeGreaterThanOrEqual(8);
    // Errors surface on blur / submit attempt, not before touching.
    expect(checkout).toContain("if (touched[field] || submitAttempted) errors[field] = message;");
    // Server validation is preserved: same schema client-side, POST re-checks.
    expect(checkout).toContain("checkoutSchema.safeParse(data)");
  });
});

describe("POST /api/coupons/validate", () => {
  it("prices with the server priceOrder + DB catalogue/coupons, guarded + rate-limited", () => {
    expect(route).toContain("priceOrder(");
    expect(route).toContain("getDbCoupons()");
    expect(route).toContain("getCatalogue({ bypassCache: true })");
    expect(route).toContain("guardDb()");
    expect(route).toContain("rateLimit(clientKey(req, \"coupon-validate\")");
    expect(route).toContain("discountPaisa: priced.discountPaisa");
    expect(route).toContain("error: priced.couponError");
  });

  it("rejects malformed bodies with 400 before any DB work", async () => {
    const bad = await POST(new Request("http://localhost/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ couponCode: "", items: [] }),
    }));
    expect(bad.status).toBe(400);
    expect((await bad.json()).ok).toBe(false);
  });

  it("accepts the `code` alias in the request shape", () => {
    expect(route).toContain("raw.couponCode ?? raw.code");
  });
});

describe("coupon apply shows discount/error; cart shows code + Remove (same store)", () => {
  it("parses a valid server response into a shown discount", () => {
    expect(parseCouponValidation({
      ok: true, couponCode: "SAVE10", subtotalPaisa: 95000,
      discountPaisa: 9500, totalPaisa: 85500,
    })).toEqual({
      ok: true, code: "SAVE10", discountPaisa: 9500,
      subtotalPaisa: 95000, totalPaisa: 85500, error: "",
    });
  });

  it("parses invalid / unavailable / malformed responses as errors, never discounts", () => {
    expect(parseCouponValidation({ ok: false, error: "Coupon code not found." }, "NOPE"))
      .toMatchObject({ ok: false, code: "NOPE", discountPaisa: 0, error: "Coupon code not found." });
    expect(parseCouponValidation({ error: "Database not configured", code: "DB_NOT_CONFIGURED" }).error)
      .toMatch(/could not be checked/);
    expect(parseCouponValidation(null).ok).toBe(false);
    expect(parseCouponValidation({ ok: true, couponCode: "X", discountPaisa: 0 }).ok).toBe(false);
  });

  it("signature changes with code and cart contents (stale discount is revalidated)", () => {
    const items = [{ productId: "a", quantity: 1 }];
    expect(couponSignature("save10", items)).toBe(couponSignature("SAVE10", items));
    expect(couponSignature("SAVE10", items))
      .not.toBe(couponSignature("SAVE10", [{ productId: "a", quantity: 2 }]));
    expect(couponSignature("SAVE10", items))
      .not.toBe(couponSignature("OTHER", items));
  });

  it("only a valid code is stored; invalid shows the error and stores nothing", () => {
    expect(hook).toContain('fetchCouponValidation(code, items)');
    expect(hook).toContain("if (storeOnValid) setCouponCode(result.code);");
    expect(hook).toContain('status: "invalid", code, discountPaisa: 0, error: result.error');
  });

  it("checkout and cart share the store code and both offer Remove", () => {
    for (const page of [checkout, cart]) {
      expect(page).toContain("useCouponValidation({");
      expect(page).toContain("couponCode, setCouponCode, lines");
      expect(page).toContain("you save {formatNpr(discountPaisa)}");
      expect(page).toContain("Remove");
    }
    expect(cart).toContain("Coupon {couponCode} applied");
    expect(cart).toContain("carried to checkout");
    // Discount is subtracted from the displayed total on both pages.
    expect(checkout).toContain("effectiveSubtotalPaisa + (deliveryPreview?.feePaisa ?? 0)");
    expect(cart).toContain("Math.max(0, subtotalPaisa - discountPaisa)");
  });
});

describe("checkout skeleton while status unknown", () => {
  it("shaped skeleton replaces the form only while unknown/hydrating", () => {
    expect(skeleton).toContain("export function SkeletonCheckout()");
    expect(skeleton).toContain("data-skeleton-checkout");
    expect(skeleton).toContain("lg:grid-cols-3");
    expect(checkout).toContain("backend.loading || backend.status === \"unknown\"");
    expect(checkout).toContain(") : statusUnknown ? (\n        <SkeletonCheckout />");
    // Banner + Retry stay reachable above the skeleton.
    expect(checkout.indexOf("Checking whether ordering is available…"))
      .toBeLessThan(checkout.indexOf("<SkeletonCheckout />"));
  });
});
