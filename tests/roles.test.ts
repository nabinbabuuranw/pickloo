import { describe, expect, it } from "vitest";
import {
  adjustedStock, canAccessModule, dashboardLinkForRole, deliveryStatusForOrder, financeTotals,
  isLowStock, modulesForRole, orderStatusForDelivery, toCsv,
  MODULES, STAFF_ROLES,
} from "@/lib/roles";

describe("RBAC permission matrix", () => {
  it("super_admin accesses every module", () => {
    for (const m of MODULES) expect(canAccessModule("super_admin", m)).toBe(true);
  });
  it("each department role accesses only its own module", () => {
    for (const role of STAFF_ROLES.filter((r) => r !== "super_admin")) {
      expect(modulesForRole(role)).toEqual([role]);
      for (const m of MODULES)
        expect(canAccessModule(role, m)).toBe(m === role);
    }
  });
  it("customers (no role) access nothing", () => {
    for (const m of MODULES) {
      expect(canAccessModule(null, m)).toBe(false);
      expect(canAccessModule(undefined, m)).toBe(false);
    }
    expect(modulesForRole(null)).toEqual([]);
  });
  it("dashboard link only for admin/staff, to their own dashboard", () => {
    expect(dashboardLinkForRole("super_admin")).toEqual({ href: "/admin", label: "Admin Dashboard" });
    expect(dashboardLinkForRole("finance")?.href).toBe("/finance");
    expect(dashboardLinkForRole("support")?.href).toBe("/support");
    expect(dashboardLinkForRole(null)).toBeNull();
    expect(dashboardLinkForRole(undefined)).toBeNull();
  });
  it("staff cannot reach admin or finance", () => {
    expect(canAccessModule("staff", "admin")).toBe(false);
    expect(canAccessModule("staff", "finance")).toBe(false);
    expect(canAccessModule("support", "inventory")).toBe(false);
    expect(canAccessModule("delivery", "finance")).toBe(false);
  });
});

describe("stock adjustment math", () => {
  it("adds and removes within bounds", () => {
    expect(adjustedStock(20, 5)).toEqual({ ok: true, stock: 25 });
    expect(adjustedStock(20, -20)).toEqual({ ok: true, stock: 0 });
  });
  it("never goes below zero", () => {
    expect(adjustedStock(3, -4).ok).toBe(false);
  });
  it("unknown stock: stock-in sets it, stock-out rejected", () => {
    expect(adjustedStock(null, 12)).toEqual({ ok: true, stock: 12 });
    expect(adjustedStock(null, -1).ok).toBe(false);
  });
  it("rejects zero/fractional adjustments", () => {
    expect(adjustedStock(10, 0).ok).toBe(false);
    expect(adjustedStock(10, 1.5).ok).toBe(false);
  });
  it("low-stock threshold", () => {
    expect(isLowStock(10)).toBe(true);
    expect(isLowStock(11)).toBe(false);
    expect(isLowStock(null)).toBe(false);
  });
});

describe("delivery <-> order status sync", () => {
  it("maps fulfilment statuses both ways", () => {
    expect(orderStatusForDelivery("picked_up")).toBe("shipped");
    expect(orderStatusForDelivery("out_for_delivery")).toBe("out_for_delivery");
    expect(orderStatusForDelivery("delivered")).toBe("delivered");
    expect(deliveryStatusForOrder("shipped")).toBe("picked_up");
    expect(deliveryStatusForOrder("delivered")).toBe("delivered");
  });
  it("assignment/failure do not move the order", () => {
    expect(orderStatusForDelivery("pending")).toBeNull();
    expect(orderStatusForDelivery("assigned")).toBeNull();
    expect(orderStatusForDelivery("failed")).toBeNull();
    expect(deliveryStatusForOrder("pending")).toBeNull();
    expect(deliveryStatusForOrder("cancelled")).toBeNull();
  });
});

describe("finance totals + CSV", () => {
  it("net = collected - refunds - expenses", () => {
    const t = financeTotals({
      collectedPaisa: 100000, refundedPaisa: 10000,
      expensesPaisa: 25000, pendingCodPaisa: 47500,
    });
    expect(t.netPaisa).toBe(65000);
    expect(t.pendingCodPaisa).toBe(47500);
  });
  it("CSV escapes commas, quotes and newlines", () => {
    const csv = toCsv(["a", "b"], [[1, 'x,"y"'], [2, null], [3, "line\nbreak"]]);
    expect(csv).toBe('a,b\n1,"x,""y"""\n2,\n3,"line\nbreak"\n');
  });
});
