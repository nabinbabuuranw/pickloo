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

describe("cancelled order archive (remove from list, never delete)", () => {
  it("default list excludes archived; archived=1 shows them", () => {
    expect(buildOrdersWhere(parseOrdersQuery(new URLSearchParams("status=cancelled"))).where)
      .toContain("archived_at IS NULL");
    expect(buildOrdersWhere(parseOrdersQuery(new URLSearchParams("status=cancelled&archived=1"))).where)
      .not.toContain("archived_at IS NULL");
  });
  it("archive is cancelled-only, idempotent, audited, no hard delete", () => {
    const src = readFileSync("src/lib/server/admin-resources.ts", "utf8");
    expect(src).toContain("status = 'cancelled' AND archived_at IS NULL");
    expect(src).toContain('"order.archive"');
    expect(src).not.toMatch(/DELETE FROM orders/);
    const page = readFileSync("src/app/(clerk)/admin/orders/page.tsx", "utf8");
    expect(page).toContain("Remove from list");
    expect(page).toContain("Show archived");
    expect(page).toContain("Keep it in the list");
    expect(page).not.toContain("Delete permanently");
  });
});
