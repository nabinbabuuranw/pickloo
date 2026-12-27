import { afterEach, describe, expect, it, vi } from "vitest";
import { DELIVERY_CONFIG, deliveryConfigured, deliveryFeePaisa, servedDistricts } from "@/lib/delivery";
import { priceOrder } from "@/lib/server/pricing";
import { notifyOwnerNewOrder } from "@/lib/server/notifications";

/**
 * PROMPT 5 demo-to-real gap audit pins:
 * - no minimum order is configured, so a single cheapest jar prices fine;
 * - delivery zones unconfigured => no district restriction, no invented
 *   fee (phone-confirmed), delivery_paisa 0 in server totals;
 * - Resend unconfigured => no fake send, explicit log line.
 */
describe("minimum order / delivery zones (unconfigured, honest)", () => {
  it("zones are empty: every district is free-text, fee is null (phone-confirmed)", () => {
    expect(DELIVERY_CONFIG.zones).toEqual([]);
    expect(deliveryConfigured()).toBe(false);
    expect(servedDistricts()).toEqual([]);
    expect(deliveryFeePaisa("Sunsari", 47500)).toBeNull();
    expect(deliveryFeePaisa("Kathmandu", 47500)).toBeNull();
    expect(deliveryFeePaisa("", 47500)).toBeNull();
  });

  it("no minimum order: one 250g jar is a valid priced order", () => {
    const priced = priceOrder([{ productId: "cute-little-pickloo-250g", quantity: 1 }]);
    expect(priced.subtotalPaisa).toBe(47500);
    expect(priced.deliveryPaisa).toBe(0); // confirmed by phone, never invented
    expect(priced.totalPaisa).toBe(47500);
    expect(priced.couponError).toBe("");
  });

  it("unknown coupon code errors instead of discounting (DEMO10 not hardcoded)", () => {
    const priced = priceOrder(
      [{ productId: "lovely-medium-pickloo-500g", quantity: 1 }],
      "DEMO10",
    );
    expect(priced.discountPaisa).toBe(0);
    expect(priced.couponError).toMatch(/not found/i);
  });
});

describe("owner email notification (Resend env-gated)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("not configured: returns not-configured, logs, sends nothing", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("ORDER_NOTIFICATION_EMAIL", "");
    vi.stubEnv("ORDER_NOTIFICATION_FROM", "");
    vi.stubEnv("ADMIN_EMAILS", "");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const result = await notifyOwnerNewOrder({
      id: "PKL-TEST",
      customerName: "Test",
      phone: "9800000000",
      totalPaisa: 47500,
    });
    expect(result).toEqual({ inApp: false, email: "not-configured" });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(expect.stringContaining("not sent"));
    expect(info).toHaveBeenCalledWith(expect.stringContaining("PKL-TEST"));
  });
});
