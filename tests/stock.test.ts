import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  adjustedStock, capQuantityForStock, daysCover, isLowStock,
  maxQuantityForStock, planSaleDeduction, planSetStock, planStockChange,
  shouldAlertLowStock, shouldRestoreStock, stockStatus,
  storefrontStockLabel,
} from "@/lib/stock";
import { addItem, setItemQuantity } from "@/lib/cart-logic";

/**
 * PROMPT 6 stock management pins (no live DB, suite style):
 * pure ledger plans + simulated movement ledger + code-structure
 * checks that every stock write goes through src/lib/server/stock.ts.
 */

interface Movement {
  delta: number; after: number | null; kind: string; reason: string;
}

/** Simulate the ledger the server writes, using the same pure plans. */
function simulateSale(stock: number | null, quantity: number) {
  const movements: Movement[] = [];
  const plan = planSaleDeduction(stock, quantity, "Cute Little Pickloo");
  if (plan.ok && plan.deducted)
    movements.push({ delta: -quantity, after: plan.after,
      kind: "sale", reason: "Order PKL-TEST" });
  return { plan, movements,
    balance: movements.length ? movements[0].after : stock };
}

describe("sale deduction (ledger-first)", () => {
  it("counted stock: exactly one sale movement and the balance drops", () => {
    const { plan, movements, balance } = simulateSale(20, 3);
    expect(plan).toMatchObject({ ok: true, deducted: true, unknown: false });
    expect(movements).toHaveLength(1);
    expect(movements[0]).toEqual({ delta: -3, after: 17,
      kind: "sale", reason: "Order PKL-TEST" });
    expect(balance).toBe(17);
  });

  it("out of stock cannot be ordered; only-N-left rejects oversell", () => {
    expect(planSaleDeduction(0, 1, "Jar")).toEqual(
      { ok: false, error: "Jar is out of stock." });
    expect(planSaleDeduction(2, 3, "Jar")).toEqual(
      { ok: false, error: "Only 2 × Jar left in stock." });
    expect(simulateSale(0, 1).movements).toHaveLength(0);
  });

  it("unknown (NULL) stock: order proceeds, nothing deducted, flagged unknown", () => {
    const { plan, movements, balance } = simulateSale(null, 5);
    expect(plan).toMatchObject({ ok: true, deducted: false, unknown: true });
    expect(movements).toHaveLength(0);
    expect(balance).toBeNull();
  });
});

describe("cancel / return restore exactly once", () => {
  it("restore guard: deducted+not-restored restores once, never twice", () => {
    const item = { stockDeducted: true, stockRestored: false };
    const movements: Movement[] = [];
    let balance: number | null = 17;
    const restore = () => {
      if (!shouldRestoreStock(item)) return;
      const plan = planStockChange(balance, 3);
      if (!plan.ok) throw new Error(plan.error);
      balance = plan.after;
      movements.push({ delta: 3, after: plan.after,
        kind: "cancel", reason: "Stock restored — order PKL-TEST cancelled" });
      item.stockRestored = true;
    };
    restore();
    restore(); // second cancel/return attempt: no-op
    expect(movements).toHaveLength(1);
    expect(balance).toBe(20);
  });

  it("never deducted (unknown stock) restores nothing", () => {
    expect(shouldRestoreStock(
      { stockDeducted: false, stockRestored: false })).toBe(false);
    expect(shouldRestoreStock(
      { stockDeducted: true, stockRestored: true })).toBe(false);
  });
});

describe("adjustments keep reason history semantics", () => {
  it("manual/damage/correction plans carry delta + resulting balance", () => {
    expect(planStockChange(20, -2)).toEqual(
      { ok: true, before: 20, after: 18, delta: -2 }); // damage
    expect(planStockChange(null, 50)).toEqual(
      { ok: true, before: null, after: 50, delta: 50 }); // first count
    expect(planStockChange(null, -1).ok).toBe(false); // remove from unknown
    expect(planStockChange(3, -4).ok).toBe(false); // below zero
    expect(adjustedStock(10, 0).ok).toBe(false); // zero adjustment
  });

  it("admin set-stock: opening, correction, clear-to-unknown, no-op", () => {
    expect(planSetStock(null, 25)).toMatchObject(
      { ok: true, changed: true, delta: 25, after: 25 });
    expect(planSetStock(null, 0)).toMatchObject(
      { ok: true, changed: true, delta: 0, after: 0 }); // opening zero count
    expect(planSetStock(25, 20)).toMatchObject(
      { ok: true, changed: true, delta: -5, after: 20 });
    expect(planSetStock(20, null)).toMatchObject(
      { ok: true, changed: true, delta: -20, after: null });
    expect(planSetStock(20, 20)).toEqual({ ok: true, changed: false });
    expect(planSetStock(null, null)).toEqual({ ok: true, changed: false });
    expect(planSetStock(20, -1).ok).toBe(false);
  });
});

describe("status, labels, thresholds", () => {
  it("status boundaries honour the per-variant threshold", () => {
    expect(stockStatus(null)).toBe("unknown");
    expect(stockStatus(0)).toBe("out");
    expect(stockStatus(10)).toBe("low");
    expect(stockStatus(11)).toBe("in");
    expect(stockStatus(3, 2)).toBe("in");
    expect(stockStatus(3, 5)).toBe("low");
    expect(isLowStock(null)).toBe(false);
    expect(isLowStock(0)).toBe(true);
  });

  it("storefront label: out / only-N-left / silent otherwise", () => {
    expect(storefrontStockLabel(0)).toBe("Out of stock");
    expect(storefrontStockLabel(4)).toBe("Only 4 left");
    expect(storefrontStockLabel(10)).toBe("Only 10 left");
    expect(storefrontStockLabel(11)).toBe("In stock");
    expect(storefrontStockLabel(null)).toBe("Availability to confirm");
    expect(storefrontStockLabel(undefined)).toBe("Availability to confirm");
    expect(storefrontStockLabel(4, 3)).toBe("In stock");
  });

  it("quantity caps at real stock, 10 when unknown", () => {
    expect(maxQuantityForStock(4)).toBe(4);
    expect(maxQuantityForStock(0)).toBe(0);
    expect(maxQuantityForStock(null)).toBe(10);
    expect(capQuantityForStock(10, 4)).toBe(4);
    expect(addItem([], "a", 10, 4)).toEqual([{ productId: "a", quantity: 4 }]);
    expect(addItem([], "a", 1, 0)).toEqual([]);
    expect(setItemQuantity([{ productId: "a", quantity: 2 }], "a", 9, 3))
      .toEqual([{ productId: "a", quantity: 3 }]);
  });
});

describe("low-stock alerts (crossing + sale to zero, never NULL)", () => {
  it("NULL stock never alerts", () => {
    expect(shouldAlertLowStock(
      { before: 20, after: null, kind: "correction" })).toBe(false);
    expect(shouldAlertLowStock(
      { before: null, after: null, kind: "sale" })).toBe(false);
  });

  it("crossing from above threshold alerts once; staying low does not repeat", () => {
    expect(shouldAlertLowStock(
      { before: 11, after: 10, kind: "sale" })).toBe(true);
    expect(shouldAlertLowStock(
      { before: 20, after: 0, kind: "damage" })).toBe(true);
    expect(shouldAlertLowStock(
      { before: 10, after: 9, kind: "sale" })).toBe(false);
    expect(shouldAlertLowStock(
      { before: 5, after: 3, kind: "manual" })).toBe(false);
    expect(shouldAlertLowStock(
      { before: 5, after: 0, kind: "damage" })).toBe(false);
  });

  it("a sale to exactly zero always alerts; first count landing low alerts", () => {
    expect(shouldAlertLowStock(
      { before: 3, after: 0, kind: "sale" })).toBe(true);
    expect(shouldAlertLowStock(
      { before: null, after: 5, kind: "opening" })).toBe(true);
    expect(shouldAlertLowStock(
      { before: null, after: 50, kind: "restock" })).toBe(false);
    expect(shouldAlertLowStock(
      { before: 5, after: 50, kind: "restock" })).toBe(false);
  });
});

describe("report: days cover", () => {
  it("stock / (sold30/30), null when unknown or no sales", () => {
    expect(daysCover(30, 30)).toBe(30);
    expect(daysCover(15, 30)).toBe(15);
    expect(daysCover(0, 30)).toBe(0);
    expect(daysCover(null, 30)).toBeNull();
    expect(daysCover(30, 0)).toBeNull();
  });
});

/* ---------------- code-structure pins ---------------- */

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}
const read = (path: string) => readFileSync(path, "utf8");

describe("ledger-first structure (no stock write without a movement)", () => {
  it("only server/stock.ts writes products.stock or inserts movements", () => {
    const offenders = walk("src")
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => !f.endsWith("src/lib/server/stock.ts"))
      .filter((f) => /UPDATE products SET stock|INSERT INTO stock_movements/
        .test(read(f)));
    expect(offenders).toEqual([]);
  });

  it("schema: threshold, movement variant/note/order/kind, purchases, stock_unknown", () => {
    const db = read("src/lib/server/db.ts");
    expect(db).toContain(
      "ADD COLUMN IF NOT EXISTS low_stock_threshold INTEGER NOT NULL DEFAULT 10");
    for (const col of ["variant", "note", "order_id", "kind"])
      expect(db).toContain(`stock_movements ADD COLUMN IF NOT EXISTS ${col}`);
    expect(db).toContain("CREATE TABLE IF NOT EXISTS purchases");
    expect(db).toContain("unit_cost_paisa");
    expect(db).toContain(
      "order_items ADD COLUMN IF NOT EXISTS stock_unknown");
    // Seed still inserts NULL stock, no fabricated inventory/movement.
    expect(db).toContain("VALUES ($1,$2,$3,$4,$5,NULL,true,$6,$7,$8)");
  });

  it("orders: sale deduction + restore via helper, stock_unknown marked", () => {
    const orders = read("src/lib/server/orders.ts");
    expect(orders).toContain("recordSaleDeduction");
    expect(orders).toContain("restoreOrderStock");
    expect(orders).toContain("stock_unknown");
    expect(orders).toContain("notifyLowStockAlerts");
  });

  it("admin products: opening/correction movements, no silent stock write", () => {
    const admin = read("src/lib/server/admin-resources.ts");
    expect(admin).toContain("setStockLevel");
    expect(admin).toContain('kind: "opening"');
    expect(admin).toContain('kind: "correction"');
    expect(admin).not.toContain("stock = CASE");
  });

  it("inventory APIs: overview/history, bulk shared reason, restock purchase", () => {
    const route = read("src/app/api/inventory/route.ts");
    expect(route).toContain("getInventoryOverview");
    expect(route).toContain("getStockHistory");
    expect(route).toContain('requireModule("inventory")');
    const bulk = read("src/app/api/inventory/bulk/route.ts");
    expect(bulk).toContain("applyStockChange");
    expect(bulk).toContain("reason");
    const restock = read("src/app/api/inventory/restock/route.ts");
    expect(restock).toContain("recordRestock");
    expect(restock).toContain("supplier");
    const server = read("src/lib/server/stock.ts");
    expect(server).toContain("INSERT INTO purchases");
    expect(server).toContain("adminEmailList()");
    expect(server).toContain("sold_30d");
  });

  it("admin UI: real inventory screen, dashboard low-stock card, order flag", () => {
    expect(read("src/app/(clerk)/admin/inventory/page.tsx"))
      .toContain("RealInventoryPage");
    const screen = read("src/components/admin-inventory.tsx");
    for (const needle of ["Bulk adjust", "Restock (purchase in)",
      "Movement history", "days cover", "cost/jar", "Not counted"])
      expect(screen).toContain(needle);
    expect(read("src/components/admin-core.tsx")).toContain("Low stock (");
    expect(read("src/app/(clerk)/admin/orders/page.tsx"))
      .toContain("stock unknown at order");
  });

  it("storefront: threshold label + caps on card/detail/quick view/cart", () => {
    for (const file of ["src/components/product-card.tsx",
      "src/components/product-detail-actions.tsx",
      "src/components/quick-view.tsx",
      "src/app/products/[slug]/page.tsx",
      "src/app/cart/page.tsx"])
      expect(read(file)).toContain("storefrontStockLabel");
    expect(read("src/lib/server/catalogue.ts"))
      .toContain("lowStockThreshold");
    // Caps now flow through purchaseState (stock/low/out-preorder/
    // out/unknown), which wraps maxQuantityForStock.
    expect(read("src/components/store-provider.tsx"))
      .toContain("purchaseState({");
    expect(read("src/lib/preorder.ts")).toContain("maxQuantityForStock(stock)");
  });
});

describe("realtime stock refresh", () => {
  it("admin inventory/dashboard/products poll live and storefront refreshes stock", async () => {
    const fs = await import("node:fs");
    const read = (p: string) => fs.readFileSync(p, "utf8");
    expect(read("src/components/live-refresh.tsx")).toContain("visibilityState");
    expect(read("src/components/admin-inventory.tsx")).toContain("useLivePoll(load, 7000)");
    expect(read("src/components/admin-core.tsx")).toContain("useLivePoll(loadDashboard, 7000)");
    expect(read("src/components/admin-real.tsx")).toContain('useAdminResource("products", 7000)');
    expect(read("src/components/product-card.tsx")).toContain("useLiveStock(product.slug");
    expect(read("src/components/product-detail-actions.tsx")).toContain("useLiveStock(product.slug");
  });
});
