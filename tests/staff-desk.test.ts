import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { staffCanTransition, STAFF_TRANSITIONS } from "@/lib/staff-types";

const read = (p: string) => readFileSync(p, "utf8");

describe("staff transitions", () => {
  it("fulfilment forward only", () => {
    expect(staffCanTransition("pending", "confirmed")).toBe(true);
    expect(staffCanTransition("out_for_delivery", "delivered")).toBe(true);
    expect(staffCanTransition("delivered", "return_requested")).toBe(true);
  });
  it("never cancel/refund/returned", () => {
    for (const from of Object.keys(STAFF_TRANSITIONS)) {
      for (const to of ["cancelled", "refunded", "returned"]) {
        expect(staffCanTransition(from, to)).toBe(false);
      }
    }
  });
});

describe("staff queue leak closed", () => {
  const route = read("src/app/api/staff/orders/route.ts");
  it("no listAllOrders, SQL filtered own+unassigned", () => {
    expect(route).not.toContain("listAllOrders");
    expect(route).toContain("assigned_staff_email = ''");
    expect(route).toContain("lower(assigned_staff_email) = $2");
  });
  it("selects no email/prices/coupon", () => {
    const select = route.slice(route.indexOf("SELECT id"), route.indexOf("FROM orders"));
    for (const bad of ["customer_email", "unit_price", "coupon", "discount", "clerk"]) {
      expect(select.toLowerCase()).not.toContain(bad);
    }
  });
  it("batch PATCH reports ok/failed and gates transitions", () => {
    expect(route).toContain("staffCanTransition");
    expect(route).toContain("failed.push");
  });
});

describe("cod shared idempotent", () => {
  const cod = read("src/lib/server/cod.ts");
  it("checks existing collected row before insert", () => {
    expect(cod).toContain("status = 'collected'");
    expect(cod.indexOf("existing")).toBeLessThan(cod.indexOf("INSERT INTO payments"));
    expect(cod).toContain("alreadyRecorded");
  });
  it("finance route uses shared helper", () => {
    expect(read("src/app/api/finance/cod-collect/route.ts"))
      .toContain("recordCodCollection");
  });
});

describe("packing + outcome guards", () => {
  it("packing claim 409 for other holder", () => {
    const r = read("src/app/api/staff/packing/route.ts");
    expect(r).toContain("Being packed by");
    expect(r).toContain("409");
  });
  it("refused keeps status, returned needs delivered", () => {
    const r = read("src/app/api/staff/outcome/route.ts");
    expect(r).toContain("'failed'");
    expect(r).toContain("only be recorded after the order was delivered");
  });
  it("stock route has no price", () => {
    const r = read("src/app/api/staff/stock/route.ts");
    expect(r).not.toContain("price_paisa");
  });
});
