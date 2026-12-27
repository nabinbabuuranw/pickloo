import { describe, expect, it } from "vitest";
import {
  ORDER_STATUSES, ROLES, activeBanner, adjustStock, approveReturn,
  calculateOrderTotals, can, canCustomerCancel,
  canCustomerRequestReturn, canTransitionOrder, canTransitionTicket,
  createDemoOrder, migrateDemoDb, nextOrderStatuses, normaliseOrderStatus,
  normaliseRole, ordersToCsv, processReturnRefund, reportAggregates,
  requestOrderCancellation, requestOrderReturn,
  seedDemoDb, transitionOrder, validateCoupon,
} from "@/lib/demo-db";
import { validateAttachment } from "@/components/support-ui";

describe("demo permissions (master-prompt roles, Phase 5)", () => {
  it("has exactly the master-prompt staff roles + customer", () => {
    expect(ROLES).toEqual(["customer","super_admin","admin","order_manager",
      "product_manager","customer_support","inventory_manager"]);
  });
  it("super admin has all, customer has none", () => {
    expect(can("super_admin", "audit:read")).toBe(true);
    expect(can("super_admin", "settings:write")).toBe(true);
    expect(can("super_admin", "banners:write")).toBe(true);
    expect(can("customer", "orders:read")).toBe(false);
  });
  it("staff roles are scoped", () => {
    expect(can("customer_support", "support:write")).toBe(true);
    expect(can("customer_support", "refunds:write")).toBe(false);
    expect(can("order_manager", "returns:write")).toBe(true);
    expect(can("order_manager", "refunds:write")).toBe(true);
    expect(can("order_manager", "products:write")).toBe(false);
    expect(can("product_manager", "banners:write")).toBe(true);
    expect(can("product_manager", "pages:write")).toBe(true);
    expect(can("product_manager", "returns:write")).toBe(false);
    expect(can("inventory_manager", "inventory:write")).toBe(true);
    expect(can("order_manager", "orders:write")).toBe(true);
    expect(can("order_manager", "settings:write")).toBe(false);
    expect(can("admin", "reports:read")).toBe(true);
    expect(can("admin", "roles:read")).toBe(true);
    expect(can("admin", "audit:read")).toBe(false);
  });
  it("migrates pre-Phase-5 role names", () => {
    expect(normaliseRole("manager")).toBe("admin");
    expect(normaliseRole("order")).toBe("order_manager");
    expect(normaliseRole("support")).toBe("customer_support");
    expect(normaliseRole("inventory")).toBe("inventory_manager");
    expect(normaliseRole("finance")).toBe("order_manager");
    expect(normaliseRole("super_admin")).toBe("super_admin");
    expect(normaliseRole("bogus")).toBe("customer");
    const legacy = structuredClone(seedDemoDb()) as unknown as
      { staff: { role: string }[]; banners?: unknown };
    legacy.staff[0].role = "manager";
    delete legacy.banners;
    const migrated = migrateDemoDb(legacy as never);
    expect(migrated.staff[0].role).toBe("admin");
    expect(migrated.banners.length).toBeGreaterThan(0);
  });
});

describe("demo seed honesty", () => {
  it("seed is explicitly demo-labelled", () => {
    const db = seedDemoDb();
    expect(db.profile.fullName).toContain("Demo");
    expect(db.orders.every((o) => o.demo && o.id.startsWith("DEMO-"))).toBe(true);
    expect(db.deliveryZones.every((z) => z.feePaisa === null)).toBe(true);
    expect(db.products).toHaveLength(3);
    expect(db.banners.every((b) => b.active)).toBe(true);
    expect(db.pages.filter((p) => p.status === "draft").length).toBeGreaterThan(0);
    expect(db.faqs.length).toBeGreaterThan(0);
    expect(activeBanner(db, "promo")?.ctaLink).toBe("/shop");
  });
});

describe("coupon + totals (pure, server-ready)", () => {
  const db = seedDemoDb();
  const coupon = db.coupons[0]; // DEMO10, 10%, min Rs.500
  it("validates percent coupon", () => {
    expect(validateCoupon(coupon, 100_000)).toEqual({ ok: true, discountPaisa: 10_000 });
  });
  it("rejects below-minimum, inactive, expired, missing", () => {
    expect(validateCoupon(coupon, 40_000).ok).toBe(false);
    expect(validateCoupon({ ...coupon, active: false }, 100_000).ok).toBe(false);
    expect(validateCoupon({ ...coupon, expiresAt: "2020-01-01" }, 100_000).ok).toBe(false);
    expect(validateCoupon(undefined, 100_000).ok).toBe(false);
  });
  it("calculates totals with delivery pending as null", () => {
    const totals = calculateOrderTotals(
      [{ unitPricePaisa: 95_000, quantity: 2 }], coupon, null);
    expect(totals.subtotalPaisa).toBe(190_000);
    expect(totals.discountPaisa).toBe(19_000);
    expect(totals.deliveryPaisa).toBeNull();
    expect(totals.totalPaisa).toBe(171_000);
  });
  it("enforces usage + per-customer limits and start date", () => {
    const limited = { ...coupon, usageLimit: 1, perCustomerLimit: 1 };
    const usage = [{ id: "u1", couponId: coupon.id, code: coupon.code,
      customerId: "demo-customer-1", orderId: "DEMO-1", createdAt: "2026-12-26" }];
    expect(validateCoupon(limited, 100_000, { usages: usage }).ok).toBe(false);
    expect(validateCoupon({ ...coupon, perCustomerLimit: 1 }, 100_000,
      { usages: usage, customerId: "demo-customer-1" }).ok).toBe(false);
    expect(validateCoupon({ ...coupon, perCustomerLimit: 1 }, 100_000,
      { usages: usage, customerId: "demo-customer-2" }).ok).toBe(true);
    expect(validateCoupon({ ...coupon, startsAt: "2999-01-01" }, 100_000).ok).toBe(false);
  });
  it("scopes discount to category/product lines only", () => {
    const lines = [
      { productId: "lovely-medium-pickloo-500g", categoryId: "chicken-pickle",
        unitPricePaisa: 95_000, quantity: 1 },
      { productId: "other", categoryId: "other-cat", unitPricePaisa: 50_000, quantity: 1 },
    ];
    const byProduct = { ...coupon, scopeType: "product" as const,
      scopeId: "lovely-medium-pickloo-500g", minSubtotalPaisa: 0 };
    expect(validateCoupon(byProduct, 145_000, { lines }))
      .toEqual({ ok: true, discountPaisa: 9_500 });
    expect(validateCoupon({ ...byProduct, scopeId: "nope" }, 145_000, { lines }).ok).toBe(false);
    const byCategory = { ...coupon, scopeType: "category" as const,
      scopeId: "chicken-pickle", minSubtotalPaisa: 0 };
    expect(validateCoupon(byCategory, 145_000, { lines }))
      .toEqual({ ok: true, discountPaisa: 9_500 });
  });
  it("records coupon usage on demo order creation", () => {
    const { db: next } = createDemoOrder(seedDemoDb(),
      { fullName: "Demo Buyer", phone: "9812345678", province: "Koshi", district: "Sunsari",
        municipality: "Inaruwa", ward: "1", locality: "Demo", address: "Demo address" },
      [{ productId: "lovely-medium-pickloo-500g", name: "Lovely Medium Pickloo",
         weightGrams: 500, unitPricePaisa: 95_000, quantity: 1 }],
      "DEMO10");
    expect(next.couponUsages).toHaveLength(1);
    expect(next.orders[0].municipality).toBe("Inaruwa");
    expect(next.orders[0].ward).toBe("1");
  });
});

describe("demo order flow", () => {
  it("creates DEMO order + payment + admin notification, original untouched", () => {
    const db = seedDemoDb();
    const before = db.orders.length;
    const { db: next, order } = createDemoOrder(db,
      { fullName: "Demo Buyer", phone: "9812345678", province: "Koshi", district: "Sunsari",
        city: "Inaruwa", locality: "Demo", address: "Demo address" },
      [{ productId: "lovely-medium-pickloo-500g", name: "Lovely Medium Pickloo",
         weightGrams: 500, unitPricePaisa: 95_000, quantity: 1 }],
      "DEMO10");
    expect(db.orders).toHaveLength(before);
    expect(order.id).toMatch(/^DEMO-\d+$/);
    expect(order.demo).toBe(true);
    expect(order.discountPaisa).toBe(9_500);
    expect(order.totalPaisa).toBe(85_500);
    expect(order.deliveryPaisa).toBeNull();
    expect(next.orders[0].id).toBe(order.id);
    expect(next.payments[0].orderId).toBe(order.id);
    expect(next.notifications[0].audience).toBe("admin");
  });
  it("rejects empty items", () => {
    expect(() => createDemoOrder(seedDemoDb(),
      { fullName: "X", phone: "9812345678", province: "Koshi", district: "S",
        city: "I", locality: "L", address: "A" }, [])).toThrow();
  });
});

describe("support transitions + attachments", () => {
  it("allows the brief status flow, blocks skips", () => {
    expect(canTransitionTicket("open", "assigned")).toBe(true);
    expect(canTransitionTicket("assigned", "in_progress")).toBe(true);
    expect(canTransitionTicket("in_progress", "waiting_customer")).toBe(true);
    expect(canTransitionTicket("waiting_customer", "resolved")).toBe(true);
    expect(canTransitionTicket("resolved", "closed")).toBe(true);
    expect(canTransitionTicket("open", "resolved")).toBe(false);
    expect(canTransitionTicket("closed", "in_progress")).toBe(false);
    expect(canTransitionTicket("closed", "open")).toBe(true);
  });
  it("validates attachment type and size", () => {
    expect(validateAttachment({ name: "a.jpg", size: 1000, type: "image/jpeg" })).toBe("");
    expect(validateAttachment({ name: "a.exe", size: 1000, type: "application/octet-stream" })).not.toBe("");
    expect(validateAttachment({ name: "a.png", size: 6 * 1024 * 1024, type: "image/png" })).not.toBe("");
  });
});

describe("inventory + reports", () => {
  it("adjusts stock with log and floor at zero", () => {
    const db = seedDemoDb();
    const id = db.products[0].id;
    const next = adjustStock(db, id, -999, "demo test", "Demo Admin");
    expect(next.products[0].stock).toBe(0);
    expect(next.inventoryLogs[0].change).toBe(-999);
    expect(db.products[0].stock).not.toBe(0);
  });
  it("aggregates demo reports and CSV", () => {
    const db = seedDemoDb();
    const r = reportAggregates(db);
    expect(r.demo).toBe(true);
    expect(r.totalOrders).toBe(db.orders.length);
    expect(r.lowStock.length).toBeGreaterThan(0);
    expect(r.revenuePaisa).toBeGreaterThan(0);
    const csv = ordersToCsv(db);
    expect(csv.split("\n")).toHaveLength(db.orders.length + 1);
    expect(csv).toContain("DEMO-1001");
  });
});

describe("order statuses (Phase 4, 11 master-prompt statuses)", () => {
  it("has exactly the 11 statuses in order", () => {
    expect(ORDER_STATUSES).toEqual(["pending","confirmed","processing","packed",
      "shipped","out_for_delivery","delivered","cancelled","return_requested",
      "returned","refunded"]);
  });
  it("allows the forward flow, blocks skips and backwards moves", () => {
    const flow = ["pending","confirmed","processing","packed","shipped",
      "out_for_delivery","delivered"] as const;
    for (let i = 0; i < flow.length - 1; i++)
      expect(canTransitionOrder(flow[i], flow[i + 1])).toBe(true);
    expect(canTransitionOrder("pending", "shipped")).toBe(false);
    expect(canTransitionOrder("delivered", "pending")).toBe(false);
    expect(canTransitionOrder("shipped", "cancelled")).toBe(false);
  });
  it("cancel rules: only before dispatch; customer only Pending/Confirmed", () => {
    expect(nextOrderStatuses("packed")).toContain("cancelled");
    expect(canCustomerCancel("pending")).toBe(true);
    expect(canCustomerCancel("confirmed")).toBe(true);
    expect(canCustomerCancel("processing")).toBe(false);
    expect(canCustomerCancel("delivered")).toBe(false);
  });
  it("return flow Delivered -> Return Requested -> Returned -> Refunded", () => {
    expect(canCustomerRequestReturn("delivered")).toBe(true);
    expect(canCustomerRequestReturn("shipped")).toBe(false);
    let db = seedDemoDb();
    db = requestOrderReturn(db, "DEMO-1001", "demo-customer-1");
    expect(db.orders.find((o) => o.id === "DEMO-1001")?.status).toBe("return_requested");
    db = transitionOrder(db, "DEMO-1001", "returned", "admin");
    db = transitionOrder(db, "DEMO-1001", "refunded", "admin");
    const order = db.orders.find((o) => o.id === "DEMO-1001");
    expect(order?.status).toBe("refunded");
    expect(order?.paymentStatus).toBe("refunded");
    expect(order?.history.map((h) => h.status)).toContain("return_requested");
    expect(nextOrderStatuses("refunded")).toEqual([]);
    expect(nextOrderStatuses("cancelled")).toEqual([]);
  });
  it("transitionOrder enforces validity, history and COD collection", () => {
    const db = seedDemoDb();
    expect(() => transitionOrder(db, "DEMO-1006", "delivered", "admin")).toThrow();
    expect(() => transitionOrder(db, "NOPE", "confirmed", "admin")).toThrow();
    let next = transitionOrder(db, "DEMO-1002", "out_for_delivery", "admin");
    next = transitionOrder(next, "DEMO-1002", "delivered", "admin");
    const order = next.orders.find((o) => o.id === "DEMO-1002");
    expect(order?.paymentStatus).toBe("collected");
    expect(order?.history.at(-1)?.status).toBe("delivered");
    expect(db.orders.find((o) => o.id === "DEMO-1002")?.status).toBe("shipped");
  });
  it("customer cancellation checks ownership and status", () => {
    const db = seedDemoDb();
    const next = requestOrderCancellation(db, "DEMO-1006", "demo-customer-1");
    expect(next.orders.find((o) => o.id === "DEMO-1006")?.status).toBe("cancelled");
    expect(() => requestOrderCancellation(db, "DEMO-1003", "demo-customer-1")).toThrow();
    expect(() => requestOrderCancellation(db, "DEMO-1002", "demo-customer-1")).toThrow();
    expect(() => requestOrderReturn(db, "DEMO-1002", "demo-customer-1")).toThrow();
  });
  it("migrates pre-Phase-4 dispatched status to shipped", () => {
    expect(normaliseOrderStatus("dispatched")).toBe("shipped");
    expect(normaliseOrderStatus("bogus")).toBe("pending");
    const db = seedDemoDb();
    const legacy = structuredClone(db) as unknown as { orders: { status: string; history: { status: string }[] }[] };
    legacy.orders[0].status = "dispatched";
    legacy.orders[0].history[0].status = "dispatched";
    const migrated = migrateDemoDb(legacy as never);
    expect(migrated.orders[0].status).toBe("shipped");
    expect(migrated.orders[0].history[0].status).toBe("shipped");
  });
});

describe("returns inbox (Phase 5)", () => {
  it("seed has a return-requested demo order with a return record", () => {
    const db = seedDemoDb();
    const order = db.orders.find((o) => o.id === "DEMO-1007");
    expect(order?.status).toBe("return_requested");
    expect(order?.history.map((h) => h.status)).toContain("delivered");
    expect(db.returns.find((r) => r.orderId === "DEMO-1007")?.status).toBe("requested");
  });
  it("approve -> returned, refund -> refunded with processed refund record", () => {
    let db = seedDemoDb();
    db = approveReturn(db, "DEMO-1007", "order_manager", "Jar received (demo)");
    expect(db.orders.find((o) => o.id === "DEMO-1007")?.status).toBe("returned");
    expect(db.returns[0].status).toBe("received");
    expect(db.returns[0].notes).toContain("Jar received (demo)");
    db = processReturnRefund(db, "DEMO-1007", "order_manager");
    const order = db.orders.find((o) => o.id === "DEMO-1007");
    expect(order?.status).toBe("refunded");
    expect(order?.paymentStatus).toBe("refunded");
    expect(db.refunds[0].status).toBe("processed");
    expect(db.refunds[0].amountPaisa).toBe(order?.totalPaisa);
    expect(db.returns[0].status).toBe("refunded");
    expect(() => approveReturn(db, "DEMO-1007", "order_manager")).toThrow();
  });
  it("customer return request creates a return record", () => {
    const db = requestOrderReturn(seedDemoDb(), "DEMO-1001", "demo-customer-1");
    expect(db.returns[0].orderId).toBe("DEMO-1001");
    expect(db.returns[0].status).toBe("requested");
  });
});
