import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  cartPreorderSummary, formatPreorderDate, planPreorderAllocation,
  preorderCodError, purchaseState, PREORDER_MAX_QUANTITY,
} from "@/lib/preorder";
import { addItem, cartLines } from "@/lib/cart-logic";
import { allocatePreorderItem, recordSaleDeduction } from "@/lib/server/stock";
import { productSchema } from "@/lib/server/admin-resources";
import { ADMIN_NAV } from "@/lib/admin-nav";

/**
 * Pre-order pins: out-of-stock + owner-enabled morphs the button to
 * an enabled "Pre-order" (cap 10, COD only, no stock touched at
 * order time); allocation deducts exactly once. The client flag is
 * display-only — the server re-decides from the locked product row.
 */
const root = path.resolve(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");

describe("purchaseState rules", () => {
  it("in-stock and low keep existing caps and labels", () => {
    const inStock = purchaseState({ stock: 50, allowPreorder: true });
    expect(inStock.kind).toBe("in-stock");
    expect(inStock.isPreorder).toBe(false);
    expect(inStock.label).toBe("Add to Cart");
    const low = purchaseState({ stock: 3, lowStockThreshold: 10 });
    expect(low.kind).toBe("low");
    expect(low.maxQuantity).toBe(3);
    expect(low.badge).toBe("Only 3 left");
  });
  it("out + allowed morphs to enabled Pre-order, cap 10, with badge", () => {
    const s = purchaseState({
      stock: 0, allowPreorder: true, preorderDispatchDate: "2027-01-05",
    });
    expect(s.kind).toBe("out-preorder");
    expect(s.purchasable).toBe(true);
    expect(s.isPreorder).toBe(true);
    expect(s.maxQuantity).toBe(PREORDER_MAX_QUANTITY);
    expect(s.label).toBe("Pre-order");
    expect(s.badge).toBe("Pre-order · dispatch by 5 Jan 2027");
    expect(purchaseState({ stock: 0, allowPreorder: true }).badge).toBe("Pre-order");
  });
  it("out + not allowed stays disabled Out of Stock", () => {
    for (const allowPreorder of [false, undefined, null]) {
      const s = purchaseState({ stock: 0, allowPreorder });
      expect(s.kind).toBe("out");
      expect(s.purchasable).toBe(false);
      expect(s.maxQuantity).toBe(0);
    }
  });
  it("unknown stock keeps cap 10 and is never a pre-order", () => {
    const s = purchaseState({ stock: null, allowPreorder: true });
    expect(s.kind).toBe("unknown");
    expect(s.purchasable).toBe(true);
    expect(s.isPreorder).toBe(false);
    expect(s.maxQuantity).toBe(10);
  });
  it("formats dispatch dates without timezone drift", () => {
    expect(formatPreorderDate("2027-12-31")).toBe("31 Dec 2027");
    expect(formatPreorderDate(null)).toBeNull();
  });
});

describe("COD-only + mixed cart copy", () => {
  it("pre-orders refuse online payment, allow COD", () => {
    expect(preorderCodError(true, "cod")).toBeNull();
    expect(preorderCodError(true, "esewa")).toMatch(/Cash on Delivery only/);
    expect(preorderCodError(false, "esewa")).toBeNull();
  });
  it("mixed cart copy names both kinds; plain cart has none", () => {
    const mixed = cartPreorderSummary([{ isPreorder: true }, { isPreorder: false }]);
    expect(mixed.mixed).toBe(true);
    expect(mixed.copy).toMatch(/mixes in-stock and pre-order/);
    expect(cartPreorderSummary([{ isPreorder: true }]).copy).toMatch(/Cash on Delivery only/);
    expect(cartPreorderSummary([{ isPreorder: false }]).copy).toBeNull();
  });
  it("server enforces COD in the transaction; checkout disables online", () => {
    const orders = read("src/lib/server/orders.ts");
    expect(orders).toContain("preorderCodError(preorderLines.size > 0, paymentMethod)");
    const checkout = read("src/app/checkout/page.tsx");
    expect(checkout).toContain("!hasPreorder && gateways.includes");
    expect(checkout).toContain("Not for pre-orders");
  });
});

describe("cart snapshot tags (display only)", () => {
  it("snapshot survives add/merge and reaches cart lines", () => {
    let items = addItem([], "cute-little-pickloo-250g", 2, 10, {
      preorder: true, preorderDispatchDate: "2027-01-05",
    });
    items = addItem(items, "cute-little-pickloo-250g", 1, 10, {
      preorder: true, preorderDispatchDate: "2027-01-05",
    });
    const [line] = cartLines(items);
    expect(line.quantity).toBe(3);
    expect(line.isPreorder).toBe(true);
    expect(line.preorderDispatchDate).toBe("2027-01-05");
  });
  it("drawer, cart and checkout render the Pre-order tag + mixed copy", () => {
    for (const f of [
      "src/components/cart-drawer.tsx", "src/app/cart/page.tsx",
      "src/app/checkout/page.tsx",
    ]) {
      expect(read(f)).toContain("Pre-order");
      expect(read(f)).toContain("cartPreorderSummary");
    }
  });
});

/** Minimal fake PoolClient recording every statement. */
function fakeClient(product: Record<string, unknown>, item?: Record<string, unknown>) {
  const queries: { sql: string; params: unknown[] }[] = [];
  const client = {
    queries,
    async query(sql: string, params: unknown[] = []) {
      queries.push({ sql, params });
      if (sql.includes("FROM order_items oi")) return { rows: item ? [item] : [] };
      if (sql.includes("FROM products WHERE slug")) return { rows: [product] };
      if (sql.includes("UPDATE products SET stock")) product.stock = params[1];
      if (sql.includes("UPDATE order_items") && item) item.preorder_allocated = true;
      return { rows: [] };
    },
  };
  return client;
}
const baseProduct = {
  slug: "cute-little-pickloo-250g", name: "Cute Little Pickloo",
  weight_grams: 250, stock: 0, low_stock_threshold: 10, is_active: true,
  allow_preorder: true, preorder_dispatch_date: "2027-01-05",
};

describe("server recordSaleDeduction pre-order exception", () => {
  it("out + allowed: pre-order line, stock never touched", async () => {
    const client = fakeClient({ ...baseProduct });
    const sale = await recordSaleDeduction(client as never, {
      slug: baseProduct.slug, quantity: 2, orderId: "PKL-1",
    });
    expect(sale.isPreorder).toBe(true);
    expect(sale.deducted).toBe(false);
    expect(sale.preorderDispatchDate).toBe("2027-01-05");
    expect(client.queries.some((q) => q.sql.includes("UPDATE products"))).toBe(false);
    expect(client.queries.some((q) => q.sql.includes("INSERT INTO stock_movements"))).toBe(false);
  });
  it("pre-order cap is 10", async () => {
    const client = fakeClient({ ...baseProduct });
    await expect(recordSaleDeduction(client as never, {
      slug: baseProduct.slug, quantity: 11, orderId: "PKL-1",
    })).rejects.toThrow(/per pre-order/);
  });
  it("out + not allowed still rejects; unknown stock is not a pre-order", async () => {
    await expect(recordSaleDeduction(
      fakeClient({ ...baseProduct, allow_preorder: false }) as never,
      { slug: baseProduct.slug, quantity: 1, orderId: "PKL-1" },
    )).rejects.toThrow(/out of stock/);
    const sale = await recordSaleDeduction(
      fakeClient({ ...baseProduct, stock: null }) as never,
      { slug: baseProduct.slug, quantity: 1, orderId: "PKL-1" },
    );
    expect(sale.isPreorder).toBe(false);
    expect(sale.unknown).toBe(true);
  });
});

describe("allocate stock exactly once", () => {
  it("plan: already-allocated and bad states never deduct", () => {
    const base = { isPreorder: true, allocated: false, orderStatus: "pending", stock: 5, quantity: 2 };
    expect(planPreorderAllocation(base)).toEqual({ ok: true, alreadyAllocated: false, after: 3 });
    expect(planPreorderAllocation({ ...base, allocated: true }))
      .toEqual({ ok: true, alreadyAllocated: true });
    expect(planPreorderAllocation({ ...base, orderStatus: "cancelled" }).ok).toBe(false);
    expect(planPreorderAllocation({ ...base, stock: null }).ok).toBe(false);
    expect(planPreorderAllocation({ ...base, stock: 1 }).ok).toBe(false);
    expect(planPreorderAllocation({ ...base, isPreorder: false }).ok).toBe(false);
  });
  it("second allocation is a no-op: one movement, stock deducted once", async () => {
    const product = { ...baseProduct, stock: 5 };
    const item = {
      id: 7, order_id: "PKL-9", product_slug: baseProduct.slug,
      product_name: baseProduct.name, quantity: 2,
      is_preorder: true, preorder_allocated: false, order_status: "pending",
    };
    const client = fakeClient(product, item);
    const first = await allocatePreorderItem(client as never, { itemId: 7, actor: "admin" });
    expect(first.allocated).toBe(true);
    expect(first.stockAfter).toBe(3);
    const second = await allocatePreorderItem(client as never, { itemId: 7, actor: "admin" });
    expect(second.alreadyAllocated).toBe(true);
    expect(second.allocated).toBe(false);
    expect(product.stock).toBe(3);
    expect(client.queries.filter((q) => q.sql.includes("INSERT INTO stock_movements")))
      .toHaveLength(1);
  });
});

describe("schema, admin and surfaces", () => {
  it("runtime SCHEMA + migration 0005 carry the columns", () => {
    for (const src of [read("src/lib/server/db.ts"), read("migrations/0005_preorders.sql")]) {
      expect(src).toContain("allow_preorder");
      expect(src).toContain("preorder_dispatch_date");
      expect(src).toContain("is_preorder");
      expect(src).toContain("preorder_allocated");
    }
  });
  it("admin product schema accepts allow + dispatch date", () => {
    const parsed = productSchema.parse({
      slug: "x-250g", name: "X Pickle", weightGrams: 250, pricePaisa: 100,
      allowPreorder: true, preorderDispatchDate: "2027-01-05",
    });
    expect(parsed.allowPreorder).toBe(true);
    expect(() => productSchema.parse({
      slug: "x-250g", name: "X Pickle", weightGrams: 250, pricePaisa: 100,
      preorderDispatchDate: "next week",
    })).toThrow();
  });
  it("admin product UI warns; preorders page + nav entry exist", () => {
    const admin = read("src/components/admin-real.tsx");
    expect(admin).toContain("Allow pre-orders when out of stock");
    expect(admin).toContain("no dispatch date is set");
    expect(ADMIN_NAV.map(([href]) => href)).toContain("/admin/preorders");
    expect(read("src/app/(clerk)/admin/preorders/page.tsx")).toContain("Allocate stock");
    expect(read("src/app/api/admin/preorders/route.ts")).toContain("allocatePreorderItem");
  });
  it("card, detail/sticky, quick view morph to Pre-order with badge", () => {
    expect(read("src/components/product-card.tsx")).toContain("preorder={isPreorder}");
    expect(read("src/components/add-to-cart-button.tsx")).toContain('"Pre-order"');
    const detail = read("src/components/product-detail-actions.tsx");
    expect(detail).toContain("purchase.badge");
    expect(detail.match(/<AddToCartButton/g)).toHaveLength(2); // main + sticky
    expect(read("src/components/quick-view.tsx")).toContain("isPreorder");
    expect(read("src/components/use-add-to-cart-action.ts")).toContain('"preorder"');
  });
  it("orders insert + rowToOrder + notifications carry pre-order", () => {
    const orders = read("src/lib/server/orders.ts");
    expect(orders).toContain("is_preorder, preorder_dispatch_date");
    expect(orders).toContain("hasPreorder");
    expect(read("src/lib/server/notifications.ts")).toContain("PRE-ORDER");
  });
});
