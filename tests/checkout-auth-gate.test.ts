import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guestCheckoutAllowed } from "@/lib/checkout-gate";
import { funnelSummary, userAgentClass } from "@/lib/checkout-events";
const read = (p: string) => readFileSync(p, "utf8");

describe("sign-in after details gate", () => {
  it("guestCheckoutAllowed default false, only exact true", () => {
    expect(guestCheckoutAllowed({})).toBe(false);
    expect(guestCheckoutAllowed({ ALLOW_GUEST_CHECKOUT: "true" })).toBe(true);
    expect(guestCheckoutAllowed({ ALLOW_GUEST_CHECKOUT: "1" })).toBe(false);
    expect(guestCheckoutAllowed({ ALLOW_GUEST_CHECKOUT: "TRUE" })).toBe(false);
  });
  it("orders route unconditional guard, no old flag, rate 20", () => {
    const src = read("src/app/api/orders/route.ts");
    expect(src).toContain("if (!user && !guestCheckoutAllowed())");
    expect(src).not.toContain("REQUIRE_LOGIN_AT_CHECKOUT");
    expect(src).toContain('rateLimit(clientKey(req, "orders"), 20,');
  });
  it("createOrder requires account id, single caller", () => {
    const src = read("src/lib/server/orders.ts");
    expect(src).toContain("clerkUserId: string,");
    expect(src).not.toContain("clerkUserId: string | null");
    expect(src).toContain('if (!clerkUserId && !guestCheckoutAllowed()) throw new Error("An order needs an account.")');
  });
  it("inline Clerk step: withSignUp, hash, resume, dynamic", () => {
    const clerk = read("src/components/checkout-auth-clerk.tsx");
    expect(clerk).toContain("withSignUp");
    expect(clerk).toContain('routing="hash"');
    expect(clerk).toContain('fallbackRedirectUrl="/checkout?resume=1"');
    expect(clerk).toContain('signUpFallbackRedirectUrl="/checkout?resume=1"');
    const step = read("src/components/checkout-auth-step.tsx");
    expect(step).toContain("dynamic(");
    expect(step).toContain("ssr: false");
    expect(step).toContain("Edit details");
    expect(step).toContain("Your cart and details stay saved here");
  });
  it("checkout: no pre-form banner, resume once, idem sessionStorage", () => {
    const src = read("src/app/checkout/page.tsx");
    expect(src).not.toContain("loginGate");
    expect(src).toContain("pickloo-checkout-resume-once");
    expect(src).toContain("pickloo-checkout-idem-v1");
    expect(src).toContain("history.replaceState");
    expect(src).toContain("auth_abandoned");
    expect(src).toContain("This browser is not saving your details");
  });
  it("track-order stays public", () => {
    expect(read("src/app/api/orders/track/route.ts")).not.toContain("getSessionUser");
  });
  it("funnel summary + ua class, migration mirror", () => {
    expect(userAgentClass("Mozilla iPhone")).toBe("ios");
    expect(userAgentClass("Mozilla Android")).toBe("android");
    expect(userAgentClass("Mozilla Windows")).toBe("desktop");
    const f = funnelSummary([
      { event: "auth_shown", attempts: 124, avgSubtotalPaisa: 140000 },
      { event: "auth_done", attempts: 101, avgSubtotalPaisa: 141000 },
      { event: "order_created", attempts: 98, avgSubtotalPaisa: 141000 },
      { event: "auth_abandoned", attempts: 23, avgSubtotalPaisa: 139500 },
    ]);
    expect(f).toMatchObject({ reached: 124, signedIn: 101, placed: 98, lost: 23 });
    expect(read("migrations/0013_checkout_events.sql")).toContain("checkout_events");
    expect(read("src/lib/server/db.ts")).toContain("checkout_events");
    expect(read("src/components/admin-core.tsx")).toContain("Checkout funnel, last 7 days");
  });
});
