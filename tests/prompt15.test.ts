import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  areaCoverageWarnings, backfillAreasFromZones, normaliseAreaInput,
  parseDeliveryAreaCsv, resolveAreaDelivery, servedAreaDistricts,
  type DbDeliveryZone, type DeliveryArea,
} from "@/lib/delivery";
import { priceOrderWithDelivery } from "@/lib/server/pricing";
import { ALL_NEPAL_DISTRICTS } from "@/lib/nepal-districts";

/**
 * Prompt 15 — per-location delivery. Fixtures are test data only; no
 * fee/area here is a real Pickloo rate (owner enters those in admin).
 */
const area = (over: Partial<DeliveryArea>): DeliveryArea => ({
  id: 1, district: "Sunsari", areaName: "Test Area", feePaisa: 8000,
  freeAbovePaisa: 150000, minOrderPaisa: null, etaDays: 2,
  codAllowed: true, active: true, sortOrder: 0, zoneId: null, zoneName: "",
  ...over,
});
const items = [{ productId: "cute-little-pickloo-250g", quantity: 1 }]; // Rs. 475
const price = (areas: DeliveryArea[], over: Record<string, unknown> = {}) =>
  priceOrderWithDelivery(items, "", new Date(), undefined, undefined, {
    district: "Sunsari", areaId: 1, paymentMethod: "cod", areas, ...over,
  } as never);

describe("area pricing (fee from row, never client)", () => {
  it("charges the row fee and snapshots the area", () => {
    const priced = price([area({})]);
    expect(priced.deliveryPaisa).toBe(8000);
    expect(priced.totalPaisa).toBe(47500 + 8000);
    expect(priced.deliveryFeeStatus).toBe("charged");
    expect(priced.deliveryAreaId).toBe(1);
    expect(priced.deliveryAreaName).toBe("Test Area, Sunsari");
  });
  it("a client-sent fee is not an input and cannot change the total", () => {
    const priced = price([area({})], { deliveryPaisa: 1, feePaisa: 1 });
    expect(priced.deliveryPaisa).toBe(8000);
  });
  it("free-above threshold zeroes the fee; fee 0 area is free", () => {
    const big = priceOrderWithDelivery(
      [{ productId: "hot-large-pickloo-1000g", quantity: 1 }],
      "", new Date(), undefined, undefined,
      { district: "Sunsari", areaId: 1, paymentMethod: "cod",
        areas: [area({})] });
    expect(big.subtotalPaisa).toBeGreaterThanOrEqual(150000);
    expect(big.deliveryPaisa).toBe(0);
    expect(big.deliveryFeeStatus).toBe("free");
    expect(price([area({ feePaisa: 0, freeAbovePaisa: null })]))
      .toMatchObject({ deliveryPaisa: 0, deliveryFeeStatus: "free" });
  });
  it("below the area minimum order is refused", () => {
    expect(() => price([area({ minOrderPaisa: 100000 })]))
      .toThrow(/Minimum order for Test Area, Sunsari is Rs\. 1,000/);
  });
  it("COD refused where the area disallows it; online payment allowed", () => {
    expect(() => price([area({ codAllowed: false })]))
      .toThrow(/Cash on Delivery is not available/);
    expect(price([area({ codAllowed: false })], { paymentMethod: "esewa" })
      .deliveryPaisa).toBe(8000);
  });
});

describe("area gate (configured vs legacy)", () => {
  it("legacy: no active areas anywhere = phone-confirmed, fee 0", () => {
    expect(resolveAreaDelivery({
      district: "Kathmandu", areaId: null, subtotalPaisa: 47500, areas: [],
    })).toMatchObject({ configured: false, status: "phone", feePaisa: 0, error: "" });
    // inactive-only also stays legacy when nothing is selected
    expect(resolveAreaDelivery({
      district: "Sunsari", areaId: null, subtotalPaisa: 47500,
      areas: [area({ active: false })],
    }).configured).toBe(false);
    const priced = price([], { areaId: null, district: "Kathmandu" });
    expect(priced).toMatchObject({
      deliveryPaisa: 0, deliveryFeeStatus: "phone", deliveryAreaId: null,
    });
  });
  it("configured: no area selected for a served district is refused", () => {
    expect(() => price([area({})], { areaId: null }))
      .toThrow(/select your delivery area/i);
  });
  it("configured: district with no active area is unserved/refused", () => {
    expect(() => price([area({})], { areaId: null, district: "Kathmandu" }))
      .toThrow(/We do not deliver to Kathmandu yet/);
    expect(resolveAreaDelivery({
      district: "Morang", areaId: null, subtotalPaisa: 1,
      areas: [area({}), area({ id: 2, district: "Morang", active: false })],
    }).error).toMatch(/do not deliver to Morang/);
  });
  it("inactive / missing / district-mismatched area id is refused", () => {
    expect(() => price([area({ active: false }), area({ id: 2 })]))
      .toThrow(/not available right now/);
    expect(() => price([area({})], { areaId: 999 }))
      .toThrow(/not available/);
    expect(() => price([area({})], { district: "Morang" }))
      .toThrow(/selected delivery area is in Sunsari, not Morang/);
    // explicit stale id is refused even in legacy mode
    expect(resolveAreaDelivery({
      district: "Sunsari", areaId: 42, subtotalPaisa: 1, areas: [],
    }).error).toMatch(/not available/);
  });
  it("served districts + coverage warnings", () => {
    const areas = [area({}),
      area({ id: 2, district: "Morang", active: false })];
    expect(servedAreaDistricts(areas)).toEqual(["Sunsari"]);
    const warnings = areaCoverageWarnings(areas, ALL_NEPAL_DISTRICTS);
    expect(warnings.inactiveOnly).toEqual(["Morang"]);
    expect(warnings.unserved).toContain("Kathmandu");
    expect(warnings.unserved).not.toContain("Sunsari");
    expect(warnings.unserved).toHaveLength(75);
  });
});

describe("area input validation", () => {
  it("canonicalises district, rejects unknown/negative/bad ETA", () => {
    expect(normaliseAreaInput({
      district: "sunsari district", areaName: "  Test   Area ",
      feePaisa: 8000, freeAbovePaisa: null, minOrderPaisa: null,
      etaDays: null, codAllowed: true, active: true,
    })).toMatchObject({ ok: true, value: { district: "Sunsari", areaName: "Test Area" } });
    const base = {
      district: "Sunsari", areaName: "A", feePaisa: 1,
      freeAbovePaisa: null, minOrderPaisa: null, etaDays: null,
      codAllowed: true, active: true,
    };
    expect(normaliseAreaInput({ ...base, district: "Atlantis" }).ok).toBe(false);
    expect(normaliseAreaInput({ ...base, feePaisa: -1 }).ok).toBe(false);
    expect(normaliseAreaInput({ ...base, etaDays: 99 }).ok).toBe(false);
    expect(normaliseAreaInput({ ...base, areaName: " " }).ok).toBe(false);
  });
});

describe("zones -> areas backfill plan", () => {
  const zone = (over: Partial<DbDeliveryZone>): DbDeliveryZone => ({
    id: 7, name: "Local Zone", areas: "", districts: ["Sunsari", "Morang"],
    feePaisa: 10000, freeAbovePaisa: 200000, isActive: true, sortOrder: 3,
    ...over,
  });
  it("copies fee/free/active per district, named after the zone", () => {
    const rows = backfillAreasFromZones([zone({})]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      district: "Sunsari", areaName: "Local Zone", feePaisa: 10000,
      freeAbovePaisa: 200000, active: true, zoneId: 7, zoneName: "Local Zone",
      minOrderPaisa: null, etaDays: null,
    });
  });
  it("skips no-fee zones (phone-confirmed) — nothing invented", () => {
    expect(backfillAreasFromZones([zone({ feePaisa: null })])).toEqual([]);
    expect(backfillAreasFromZones([zone({ districts: [] })])).toEqual([]);
  });
  it("idempotent: duplicate (district, area) collapses to one row", () => {
    const rows = backfillAreasFromZones([zone({}), zone({ id: 8 })]);
    expect(rows).toHaveLength(2); // Sunsari + Morang, not 4
    expect(backfillAreasFromZones([zone({ districts: ["Sunsari", "sunsari"] })]))
      .toHaveLength(1);
  });
  it("SQL backfill is marker-guarded + ON CONFLICT DO NOTHING", () => {
    const db = readFileSync("src/lib/server/db.ts", "utf8");
    expect(db).toContain("CREATE TABLE IF NOT EXISTS delivery_areas");
    expect(db).toContain("UNIQUE (district, area_name)");
    expect(db).toContain("delivery_area_backfill_done");
    expect(db).toContain("WHERE z.fee_paisa IS NOT NULL");
    expect(db).toContain("ON CONFLICT (district, area_name) DO NOTHING");
    expect(db).toContain("delivery_area_id");
  });
});

describe("CSV / bulk-paste import parsing", () => {
  it("parses header + rows, NPR -> paisa, defaults cod yes/active", () => {
    const { rows, errors } = parseDeliveryAreaCsv(
      "district,area,fee,free_above,min_order,eta_days,cod\n" +
      "Sunsari,Test Area,80,1500,500,2,yes\n" +
      'Morang,"Quoted, Area",Rs. 120,,,3,no\n' +
      "Jhapa,Plain,0\n");
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      district: "Sunsari", areaName: "Test Area", feePaisa: 8000,
      freeAbovePaisa: 150000, minOrderPaisa: 50000, etaDays: 2,
      codAllowed: true, active: true,
    });
    expect(rows[1]).toMatchObject({
      areaName: "Quoted, Area", feePaisa: 12000, codAllowed: false, etaDays: 3,
    });
    expect(rows[2]).toMatchObject({ feePaisa: 0, codAllowed: true });
  });
  it("reports every bad line with its line number", () => {
    const { rows, errors } = parseDeliveryAreaCsv(
      "Sunsari,Good,80\n" +
      "Atlantis,Nowhere,80\n" +
      "Sunsari,Bad Fee,abc\n" +
      "Sunsari,Good,90\n" +
      "Morang,Bad Cod,80,,,,maybe\n" +
      "Too,Few\n");
    expect(rows).toHaveLength(1);
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4, 5, 6]);
    expect(errors[0].message).toMatch(/Unknown district/);
    expect(errors[1].message).toMatch(/not a valid NPR/);
    expect(errors[2].message).toMatch(/Duplicate area/);
    expect(errors[3].message).toMatch(/COD/);
  });
  it("blank lines ignored; empty input yields no rows", () => {
    expect(parseDeliveryAreaCsv("\n\n")).toEqual({ rows: [], errors: [] });
  });
});

describe("routes: public /delivery, staff /delivery-dashboard", () => {
  it("proxy protects the dashboard, not the public page", () => {
    const proxy = readFileSync("src/proxy.ts", "utf8");
    expect(proxy).toContain('"/delivery-dashboard(.*)"');
    expect(proxy).not.toContain('"/delivery(.*)"');
  });
  it("staff links point at /delivery-dashboard", () => {
    const dashboards = readFileSync("src/components/role-dashboards.tsx", "utf8");
    expect(dashboards).toContain('"/delivery-dashboard"');
    expect(dashboards).not.toContain('href="/delivery"');
  });
  it("smoke checks public /delivery + protected dashboard", () => {
    const smoke = readFileSync("scripts/smoke.mjs", "utf8");
    expect(smoke).toContain('"/delivery-dashboard"');
    expect(smoke).toContain('GET /delivery public 200');
  });
  it("admin area APIs require admin", () => {
    for (const path of [
      "src/app/api/admin/shipping/areas/route.ts",
      "src/app/api/admin/shipping/areas/[id]/route.ts",
      "src/app/api/admin/shipping/areas/duplicate/route.ts",
      "src/app/api/admin/shipping/areas/import/route.ts",
    ]) {
      expect(readFileSync(path, "utf8")).toContain("requireAdmin");
    }
  });
});
