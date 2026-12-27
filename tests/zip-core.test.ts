import { describe, expect, it } from "vitest";
import {
  minOrderError, minOrderTotalPaisa, normaliseZoneInput, resolveDbDelivery,
  type DbDeliveryZone,
} from "@/lib/delivery";
import {
  ALL_NEPAL_DISTRICTS, canonicalDistrict, districtsOfProvince,
  normaliseDistrict, provinceForDistrict,
} from "@/lib/nepal-districts";
import { ownerEmailConfigured, ownerEmailTarget } from "@/lib/server/notifications";
import { last7NepalDays, startOfNepalDay } from "@/lib/server/dashboard-stats";

const zone = (over: Partial<DbDeliveryZone>): DbDeliveryZone => ({
  id: 1, name: "Local", areas: "", districts: ["Sunsari"],
  feePaisa: 10000, freeAbovePaisa: 200000, isActive: true, sortOrder: 0,
  ...over,
});

describe("nepal districts", () => {
  it("has all 77 districts, unique", () => {
    expect(ALL_NEPAL_DISTRICTS).toHaveLength(77);
    expect(new Set(ALL_NEPAL_DISTRICTS).size).toBe(77);
    expect(districtsOfProvince("Koshi")).toContain("Sunsari");
    expect(districtsOfProvince("Nope")).toEqual([]);
  });
  it("normalises and canonicalises", () => {
    expect(normaliseDistrict("  Sunsari District ")).toBe("sunsari");
    expect(canonicalDistrict("sunsari")).toBe("Sunsari");
    expect(canonicalDistrict("Rukum East")).toBe("Rukum East");
    expect(canonicalDistrict("Atlantis")).toBeNull();
    expect(provinceForDistrict("Morang")).toBe("Koshi");
    expect(provinceForDistrict("Atlantis")).toBeNull();
  });
});

describe("db delivery zones", () => {
  it("no active zone = not configured, phone flow preserved", () => {
    expect(resolveDbDelivery("Kathmandu", 50000, []))
      .toMatchObject({ configured: false, status: "phone", feePaisa: 0, error: "" });
    expect(resolveDbDelivery("Sunsari", 50000, [zone({ isActive: false })]).configured)
      .toBe(false);
  });
  it("active zone charges fee, free over threshold, null fee = phone", () => {
    expect(resolveDbDelivery("sunsari district", 50000, [zone({})]))
      .toMatchObject({ configured: true, status: "charged", feePaisa: 10000 });
    expect(resolveDbDelivery("Sunsari", 200000, [zone({})]))
      .toMatchObject({ status: "free", feePaisa: 0 });
    expect(resolveDbDelivery("Sunsari", 50000, [zone({ feePaisa: null })]))
      .toMatchObject({ status: "phone", feePaisa: 0 });
  });
  it("unserved district refused with phone once zones are active", () => {
    const r = resolveDbDelivery("Kathmandu", 50000, [zone({})], "+977 9716311232");
    expect(r.error).toContain("do not deliver to Kathmandu");
    expect(r.error).toContain("+977 9716311232");
  });
  it("first matching zone by sort order wins", () => {
    const r = resolveDbDelivery("Sunsari", 1000, [
      zone({ id: 2, name: "Wide", feePaisa: 20000, sortOrder: 5 }),
      zone({ id: 1, name: "Local", feePaisa: 5000, sortOrder: 1 }),
    ]);
    expect(r.zone?.name).toBe("Local");
    expect(r.feePaisa).toBe(5000);
  });
  it("zone input validation canonicalises and rejects bad data", () => {
    const ok = normaliseZoneInput({
      name: " Local ", districts: ["sunsari", "Sunsari", "morang"],
      feePaisa: null, freeAbovePaisa: null, isActive: true,
    });
    expect(ok.ok && ok.value.districts).toEqual(["Sunsari", "Morang"]);
    expect(normaliseZoneInput({
      name: "X zone", districts: ["Atlantis"], feePaisa: 1,
      freeAbovePaisa: null, isActive: false,
    }).ok).toBe(false);
    expect(normaliseZoneInput({
      name: "X zone", districts: [], feePaisa: 1,
      freeAbovePaisa: null, isActive: true,
    }).ok).toBe(false);
    expect(normaliseZoneInput({
      name: "X zone", districts: [], feePaisa: -5,
      freeAbovePaisa: null, isActive: false,
    }).ok).toBe(false);
  });
});

describe("minimum order env", () => {
  it("parses rupees, ignores junk/zero", () => {
    expect(minOrderTotalPaisa({})).toBe(0);
    expect(minOrderTotalPaisa({ MIN_ORDER_TOTAL: "0" })).toBe(0);
    expect(minOrderTotalPaisa({ MIN_ORDER_TOTAL: "abc" })).toBe(0);
    expect(minOrderTotalPaisa({ MIN_ORDER_TOTAL: "500" })).toBe(50000);
    expect(minOrderError(40000, { MIN_ORDER_TOTAL: "500" })).toContain("Minimum order");
    expect(minOrderError(50000, { MIN_ORDER_TOTAL: "500" })).toBe("");
    expect(minOrderError(1, {})).toBe("");
  });
});

describe("owner email env aliases", () => {
  it("accepts ORDER_NOTIFICATION_TO and legacy EMAIL", () => {
    expect(ownerEmailConfigured({
      RESEND_API_KEY: "k", ORDER_NOTIFICATION_TO: "a@b.c",
      ORDER_NOTIFICATION_FROM: "Pickloo <o@b.c>",
    })).toBe(true);
    expect(ownerEmailConfigured({
      RESEND_API_KEY: "k", ORDER_NOTIFICATION_EMAIL: "a@b.c",
      ORDER_NOTIFICATION_FROM: "Pickloo <o@b.c>",
    })).toBe(true);
    expect(ownerEmailTarget({
      ORDER_NOTIFICATION_TO: "to@b.c", ORDER_NOTIFICATION_EMAIL: "old@b.c",
    }).to).toBe("to@b.c");
    expect(ownerEmailConfigured({ RESEND_API_KEY: "k" })).toBe(false);
  });
});

describe("dashboard Nepal days", () => {
  it("start of Nepal day is 18:15 UTC previous day", () => {
    // 2026-12-27 12:00 Nepal = 06:15 UTC
    expect(startOfNepalDay(new Date("2026-12-27T06:15:00Z")).toISOString())
      .toBe("2026-12-26T18:15:00.000Z");
    // just after Nepal midnight
    expect(startOfNepalDay(new Date("2026-12-26T18:20:00Z")).toISOString())
      .toBe("2026-12-26T18:15:00.000Z");
  });
  it("buckets last 7 days oldest first", () => {
    const now = new Date("2026-12-27T06:15:00Z");
    const days = last7NepalDays([
      { createdAt: new Date("2026-12-27T01:00:00Z"), totalPaisa: 47500 },
      { createdAt: new Date("2026-12-26T19:00:00Z"), totalPaisa: 95000 }, // Nepal 27th 00:45
      { createdAt: new Date("2026-12-21T06:00:00Z"), totalPaisa: 100 },
    ], now);
    expect(days).toHaveLength(7);
    expect(days[6]).toMatchObject({ date: "2026-12-27", orders: 2, valuePaisa: 142500 });
    expect(days[0].date).toBe("2026-12-21");
    expect(days[0].valuePaisa).toBe(100);
  });
});
