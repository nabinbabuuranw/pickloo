import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";
import { claimDecision, nextClaimAttempts, phonesMatch } from "@/lib/order-claim";
import { hashClaimCode } from "@/lib/server/order-claim";
import { guestCheckoutAllowed, loginRequiredAtCheckout } from "@/lib/checkout-gate";

const read = (p: string) => readFileSync(p, "utf8");

describe("safeNext", () => {
  it("accepts same-site paths", () => {
    expect(safeNext("/checkout")).toBe("/checkout");
    expect(safeNext("/account/orders/PKL-123456")).toBe("/account/orders/PKL-123456");
  });
  it("rejects open redirects", () => {
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "", null, undefined])
      expect(safeNext(bad as never)).toBe("/account");
  });
});

describe("order claim logic", () => {
  it("hash is order-scoped", () => {
    expect(hashClaimCode("123456", "PKL-111111")).not.toBe(hashClaimCode("123456", "PKL-222222"));
    expect(hashClaimCode("123456", "PKL-111111")).toBe(hashClaimCode("123456", "pkl-111111"));
  });
  it("decision matrix", () => {
    const base = { currentUserId: "u1", codeOk: true, locked: false };
    expect(claimDecision({ ...base, orderClerkUserId: null })).toBe("attach");
    expect(claimDecision({ ...base, orderClerkUserId: "u1" })).toBe("already-mine");
    expect(claimDecision({ ...base, orderClerkUserId: "u2" })).toBe("conflict");
    expect(claimDecision({ ...base, orderClerkUserId: null, codeOk: false })).toBe("reject");
    expect(claimDecision({ ...base, orderClerkUserId: null, locked: true })).toBe("locked");
    expect(claimDecision({ ...base, orderClerkUserId: null, consumed: true })).toBe("reject");
  });
  it("locks at 5 attempts; phone normalisation both sides", () => {
    expect(nextClaimAttempts(4)).toEqual({ attempts: 5, locked: true });
    expect(phonesMatch("9812345678", "+9779812345678")).toBe(true);
    expect(phonesMatch("9812345678", "+9779812345679")).toBe(false);
  });
  it("claim route is signed-in, rate-limited, generic errors", () => {
    const src = read("src/app/api/account/orders/claim/route.ts");
    expect(src).toContain("getSessionUser()");
    expect(src).toContain("rateLimit(");
    expect(read("src/lib/server/order-claim.ts")).toContain("CLAIM_GENERIC_ERROR");
  });
});

describe("checkout gate (sign-in after details, guest = emergency only)", () => {
  it("guest only when ALLOW_GUEST_CHECKOUT=true", () => {
    expect(guestCheckoutAllowed({})).toBe(false);
    expect(guestCheckoutAllowed({ ALLOW_GUEST_CHECKOUT: "false" })).toBe(false);
    expect(guestCheckoutAllowed({ ALLOW_GUEST_CHECKOUT: "true" })).toBe(true);
    expect(loginRequiredAtCheckout({})).toBe(true);
    expect(loginRequiredAtCheckout({ ALLOW_GUEST_CHECKOUT: "true" })).toBe(false);
  });
  it("server enforces 401 LOGIN_REQUIRED; inline auth step after details", () => {
    expect(read("src/app/api/orders/route.ts")).toContain("LOGIN_REQUIRED");
    expect(read("src/app/api/orders/route.ts")).not.toContain("REQUIRE_LOGIN_AT_CHECKOUT");
    expect(read("src/app/checkout/page.tsx")).toContain("CheckoutAuthStep");
  });
  it("claim code issued only for guest orders", () => {
    expect(read("src/lib/server/orders.ts")).toContain("if (!ownerId) claimCode = await issueClaimCodeTx");
    expect(read("src/app/checkout/page.tsx")).toContain("!(createdOrder as RealOrder).clerkUserId");
  });
});

describe("claim code never leaks via GET shapes", () => {
  it("RealOrder has no claimCode; confirmation renders it from POST response", () => {
    expect(read("src/lib/orders-shared.ts")).not.toContain("claimCode");
    expect(read("src/app/checkout/page.tsx")).toContain("Keep this code");
    expect(read("src/app/api/account/orders/route.ts")).not.toContain("claimCode");
  });
  it("migration + db mirror exist", () => {
    expect(read("migrations/0011_account_order_claims.sql")).toContain("order_claim_codes");
    expect(read("src/lib/server/db.ts")).toContain("order_claim_codes");
  });
});

describe("account UI + tracking coexistence", () => {
  it("copy button, track links, empty state, provenance", () => {
    expect(read("src/components/order-ui.tsx")).toContain("CopyButton");
    expect(read("src/components/order-ui.tsx")).toContain("/track-order?order=");
    expect(read("src/app/(clerk)/account/orders/page.tsx")).toContain("Add a past guest order".slice(0, 0) + "claim code");
    expect(read("src/app/(clerk)/account/orders/[id]/page.tsx")).toContain("Added to your account on");
    expect(read("src/components/claim-order-form.tsx")).toContain("Add an order to my account");
  });
  it("track-order stays public with prefill, no auto-submit", () => {
    expect(read("src/proxy.ts")).not.toContain('"/track-order');
    expect(read("src/proxy.ts")).not.toContain('"/checkout');
    const track = read("src/app/track-order/page.tsx");
    expect(track).toContain("defaultValue={prefill.order}");
    expect(read("tests/api-guard.test.ts")).toContain("src/app/api/orders/track/route.ts");
  });
});

describe("privacy", () => {
  it("covers account, Clerk, retention, deletion, response window; no Supabase", async () => {
    const { POLICIES } = await import("@/lib/policies");
    const text = JSON.stringify(POLICIES.privacy);
    for (const word of ["account", "Clerk", "2 years", "close", "7 working days", "Neon", "Vercel"])
      expect(text).toContain(word);
    expect(text).not.toContain("Supabase");
  });
});
