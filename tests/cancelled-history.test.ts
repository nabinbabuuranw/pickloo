import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildOrdersWhere, parseOrdersQuery } from "@/lib/orders-query";

describe("cancelled orders leave order history (owner rule)", () => {
  it("admin default/all list excludes cancelled", () => {
    const { where } = buildOrdersWhere(parseOrdersQuery(new URLSearchParams("")));
    expect(where).toContain("status <> 'cancelled'");
  });
  it("admin explicit status=cancelled still shows records", () => {
    const { where, values } = buildOrdersWhere(
      parseOrdersQuery(new URLSearchParams("status=cancelled")));
    expect(where).not.toContain("status <> 'cancelled'");
    expect(values[0]).toEqual(["cancelled"]);
  });
  it("customer history query excludes cancelled, row kept in DB", () => {
    const src = readFileSync("src/lib/server/orders.ts", "utf8");
    expect(src).toContain(
      "WHERE clerk_user_id = $1 AND status <> 'cancelled'");
    expect(src).not.toMatch(/DELETE FROM orders/);
  });
});
