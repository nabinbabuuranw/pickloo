import type { PoolClient } from "pg";
import { query } from "./db";
import { adminEmailList, notify } from "./notifications";
import {
  daysCover, planSaleDeduction, planSetStock, planStockChange,
  shouldAlertLowStock, shouldRestoreStock, stockStatus,
  type StockMovementKind,
} from "@/lib/stock";
import {
  normaliseDispatchDate, planPreorderAllocation, PREORDER_MAX_QUANTITY,
} from "@/lib/preorder";

/**
 * Ledger-first stock changes (Prompt 6). This module is the ONLY place
 * that writes products.stock: every change locks the product row,
 * updates the balance and inserts a stock_movements row (product,
 * variant, delta, kind, reason, note, order, actor, resulting balance)
 * in the caller's transaction. stock NULL = not counted, never invented.
 *
 * Low-stock alerts are returned, not sent, inside the transaction —
 * callers pass them to notifyLowStockAlerts() AFTER commit so a rolled
 * back change never alerts. Rule: crossing into low/out, or a sale to
 * exactly 0; unknown stock never alerts (see @/lib/stock).
 */
export interface StockLimitLine {
  productId: string; name: string; requested: number;
  available: number | null; cap: number; message: string;
}
/** 409-worthy stock limit with per-line detail for checkout marking. */
export class StockLimitError extends Error {
  lines: StockLimitLine[];
  constructor(lines: StockLimitLine[]) {
    super(lines.map((l) => l.message).join(" "));
    this.name = "StockLimitError";
    this.lines = lines;
  }
}

export interface LowStockAlert {
  slug: string;
  name: string;
  weightGrams: number;
  stock: number;
  threshold: number;
}

export interface StockChangeResult {
  slug: string;
  name: string;
  weightGrams: number;
  variant: string;
  before: number | null;
  after: number | null;
  delta: number;
  threshold: number;
  alert: LowStockAlert | null;
}

interface ProductRow {
  slug: string; name: string; weight_grams: number;
  stock: number | null; low_stock_threshold: number; is_active: boolean;
  allow_preorder?: boolean;
  preorder_dispatch_date?: string | Date | null;
}

async function lockProduct(
  client: PoolClient, slug: string,
): Promise<ProductRow> {
  const { rows } = await client.query(
    `SELECT slug, name, weight_grams, stock, low_stock_threshold, is_active,
            allow_preorder, preorder_dispatch_date
       FROM products WHERE slug = $1 FOR UPDATE`, [slug]);
  if (!rows[0]) throw new Error("Product not found");
  return rows[0] as ProductRow;
}

async function writeMovement(
  client: PoolClient,
  product: ProductRow,
  input: {
    delta: number; after: number | null; kind: StockMovementKind;
    reason: string; note?: string; orderId?: string | null; actor: string;
  },
): Promise<StockChangeResult> {
  const variant = `${product.weight_grams} gm`;
  await client.query(
    "UPDATE products SET stock = $2, updated_at = now() WHERE slug = $1",
    [product.slug, input.after]);
  await client.query(
    `INSERT INTO stock_movements
       (product_slug, variant, delta, stock_after, kind, reason, note, order_id, actor)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [product.slug, variant, input.delta, input.after, input.kind,
     input.reason, input.note ?? "", input.orderId ?? null, input.actor]);
  const threshold = product.low_stock_threshold ?? 10;
  const alert = input.after !== null && shouldAlertLowStock({
    before: product.stock, after: input.after, threshold, kind: input.kind,
  })
    ? { slug: product.slug, name: product.name,
        weightGrams: product.weight_grams, stock: input.after, threshold }
    : null;
  return {
    slug: product.slug, name: product.name, weightGrams: product.weight_grams,
    variant, before: product.stock, after: input.after, delta: input.delta,
    threshold, alert,
  };
}

/** Delta adjustment: manual / restock / damage / correction / cancel / return. */
export async function applyStockChange(
  client: PoolClient,
  input: {
    slug: string; delta: number; kind: StockMovementKind; reason: string;
    note?: string; orderId?: string | null; actor: string;
    allowZero?: boolean;
  },
): Promise<StockChangeResult> {
  const product = await lockProduct(client, input.slug);
  const plan = planStockChange(product.stock, input.delta,
    { allowZero: input.allowZero });
  if (!plan.ok) throw new Error(plan.error);
  return writeMovement(client, product, { ...input, after: plan.after });
}

/**
 * Set an absolute level (admin product edit, opening count). No-op when
 * unchanged; clearing to null writes a correction movement to unknown.
 * Returns null when nothing changed.
 */
export async function setStockLevel(
  client: PoolClient,
  input: {
    slug: string; stock: number | null; kind?: StockMovementKind;
    reason: string; note?: string; actor: string;
  },
): Promise<StockChangeResult | null> {
  const product = await lockProduct(client, input.slug);
  const plan = planSetStock(product.stock, input.stock);
  if (!plan.ok) throw new Error(plan.error);
  if (!plan.changed) return null;
  return writeMovement(client, product, {
    delta: plan.delta, after: plan.after,
    kind: input.kind ?? "correction", reason: input.reason,
    note: input.note, actor: input.actor,
  });
}

/**
 * Sale deduction at order creation. Counted stock is validated and
 * deducted with a 'sale' movement; unknown stock proceeds undeducted
 * and is flagged so the order item can be marked stock_unknown.
 *
 * Pre-order exception (server decides from the locked row, never the
 * client flag): counted stock 0 + owner-enabled allow_preorder means
 * the line is a pre-order — NO stock is touched, no movement is
 * written; allocation happens exactly once later via
 * allocatePreorderItem(). Cap 10 jars per pre-order line.
 */
export async function recordSaleDeduction(
  client: PoolClient,
  input: { slug: string; quantity: number; orderId: string; actor?: string },
): Promise<{
  deducted: boolean; unknown: boolean; alert: LowStockAlert | null;
  isPreorder: boolean; preorderDispatchDate: string | null;
}> {
  const product = await lockProduct(client, input.slug);
  if (!product.is_active)
    throw new Error(`Product unavailable: ${product.name}`);
  if (product.stock !== null && product.stock <= 0 && product.allow_preorder) {
    if (input.quantity > PREORDER_MAX_QUANTITY)
      throw new StockLimitError([{
        productId: product.slug, name: product.name,
        requested: input.quantity, available: 0,
        cap: PREORDER_MAX_QUANTITY,
        message: `Only ${PREORDER_MAX_QUANTITY} × ${product.name} per pre-order. Please reduce the quantity or call us for a larger order.`,
      }]);
    return {
      deducted: false, unknown: false, alert: null, isPreorder: true,
      preorderDispatchDate: normaliseDispatchDate(product.preorder_dispatch_date),
    };
  }
  const plan = planSaleDeduction(product.stock, input.quantity, product.name);
  if (!plan.ok)
    throw new StockLimitError([{
      productId: product.slug, name: product.name,
      requested: input.quantity, available: product.stock,
      cap: product.stock ?? 10, message: plan.error,
    }]);
  if (!plan.deducted)
    return { deducted: false, unknown: true, alert: null, isPreorder: false, preorderDispatchDate: null };
  const result = await writeMovement(client, product, {
    delta: -input.quantity, after: plan.after, kind: "sale",
    reason: `Order ${input.orderId}`, orderId: input.orderId,
    actor: input.actor ?? "order",
  });
  return {
    deducted: true, unknown: false, alert: result.alert,
    isPreorder: false, preorderDispatchDate: null,
  };
}

/**
 * Allocate arrived stock to one pre-order line, exactly once: the
 * order-item row is locked, an already-allocated line is a no-op,
 * and the deduction is a ledger 'sale' movement in the caller's
 * transaction. Sets stock_deducted so a later cancellation restores
 * through the existing exactly-once restore path.
 */
export async function allocatePreorderItem(
  client: PoolClient,
  input: { itemId: number; actor: string },
): Promise<{
  allocated: boolean; alreadyAllocated: boolean;
  orderId: string; slug: string; quantity: number;
  stockAfter: number | null; alert: LowStockAlert | null;
}> {
  const { rows } = await client.query(
    `SELECT oi.id, oi.order_id, oi.product_slug, oi.product_name,
            oi.quantity, oi.is_preorder, oi.preorder_allocated,
            o.status AS order_status
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
      WHERE oi.id = $1 FOR UPDATE OF oi`, [input.itemId]);
  if (!rows[0]) throw new Error("Pre-order line not found");
  const item = rows[0];
  const product = await lockProduct(client, item.product_slug);
  const plan = planPreorderAllocation({
    isPreorder: Boolean(item.is_preorder),
    allocated: Boolean(item.preorder_allocated),
    orderStatus: item.order_status,
    stock: product.stock,
    quantity: item.quantity,
    productName: product.name,
  });
  if (!plan.ok) throw new Error(plan.error);
  if (plan.alreadyAllocated)
    return {
      allocated: false, alreadyAllocated: true,
      orderId: item.order_id, slug: item.product_slug,
      quantity: item.quantity, stockAfter: product.stock, alert: null,
    };
  const result = await writeMovement(client, product, {
    delta: -item.quantity, after: plan.after, kind: "sale",
    reason: `Pre-order allocation — order ${item.order_id}`,
    orderId: item.order_id, actor: input.actor,
  });
  await client.query(
    `UPDATE order_items
        SET preorder_allocated = true, preorder_allocated_at = now(),
            stock_deducted = true
      WHERE id = $1`, [input.itemId]);
  return {
    allocated: true, alreadyAllocated: false,
    orderId: item.order_id, slug: item.product_slug,
    quantity: item.quantity, stockAfter: plan.after, alert: result.alert,
  };
}

export interface PreorderLine {
  itemId: number; orderId: string; orderStatus: string;
  customerName: string; phone: string;
  slug: string; name: string; weightGrams: number; quantity: number;
  dispatchDate: string | null; allocated: boolean;
  allocatedAt: string | null; productStock: number | null;
  createdAt: string;
}

/** Admin pre-order queue: pending first, earliest dispatch first. */
export async function listPreorders(): Promise<PreorderLine[]> {
  const rows = await query(
    `SELECT oi.id AS item_id, oi.order_id, o.status AS order_status,
            o.customer_name, o.phone, oi.product_slug, oi.product_name,
            oi.weight_grams, oi.quantity, oi.preorder_dispatch_date,
            oi.preorder_allocated, oi.preorder_allocated_at,
            p.stock AS product_stock, o.created_at
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN products p ON p.slug = oi.product_slug
      WHERE oi.is_preorder
      ORDER BY oi.preorder_allocated ASC,
               oi.preorder_dispatch_date ASC NULLS LAST,
               o.created_at ASC, oi.id ASC
      LIMIT 500`);
  /* eslint-disable @typescript-eslint/no-explicit-any */
  return rows.map((r: any) => ({
    itemId: Number(r.item_id),
    orderId: r.order_id,
    orderStatus: r.order_status,
    customerName: r.customer_name,
    phone: r.phone,
    slug: r.product_slug,
    name: r.product_name,
    weightGrams: r.weight_grams,
    quantity: r.quantity,
    dispatchDate: normaliseDispatchDate(r.preorder_dispatch_date),
    allocated: Boolean(r.preorder_allocated),
    allocatedAt: r.preorder_allocated_at
      ? new Date(r.preorder_allocated_at).toISOString() : null,
    productStock: r.product_stock ?? null,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

/**
 * Restore stock for a cancelled/returned order, exactly once per item
 * (stock_deducted + stock_restored flags, rows locked). Items sold
 * while stock was unknown were never deducted, so nothing restores.
 */
export async function restoreOrderStock(
  client: PoolClient,
  input: { orderId: string; to: "cancelled" | "returned"; actor: string },
): Promise<LowStockAlert[]> {
  const items = await client.query(
    `SELECT id, product_slug, quantity, stock_deducted, stock_restored
       FROM order_items WHERE order_id = $1 FOR UPDATE`, [input.orderId]);
  const alerts: LowStockAlert[] = [];
  for (const item of items.rows) {
    if (!shouldRestoreStock({
      stockDeducted: item.stock_deducted, stockRestored: item.stock_restored,
    })) continue;
    const result = await applyStockChange(client, {
      slug: item.product_slug, delta: item.quantity,
      kind: input.to === "cancelled" ? "cancel" : "return",
      reason: `Stock restored — order ${input.orderId} ${input.to}`,
      orderId: input.orderId, actor: input.actor,
    });
    if (result.alert) alerts.push(result.alert);
    await client.query(
      "UPDATE order_items SET stock_restored = true WHERE id = $1", [item.id]);
  }
  return alerts;
}

/** Restock: purchase record + 'restock' movement, one transaction. */
export async function recordRestock(
  client: PoolClient,
  input: {
    slug: string; quantity: number; supplier: string;
    unitCostPaisa?: number | null; batch?: string;
    expiryDate?: string | null; note?: string; actor: string;
  },
): Promise<{ purchase: Record<string, unknown>; change: StockChangeResult }> {
  const product = await lockProduct(client, input.slug);
  const variant = `${product.weight_grams} gm`;
  const inserted = await client.query(
    `INSERT INTO purchases
       (product_slug, variant, supplier, quantity, unit_cost_paisa, batch,
        expiry_date, note, actor)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [input.slug, variant, input.supplier, input.quantity,
     input.unitCostPaisa ?? null, input.batch ?? "",
     input.expiryDate || null, input.note ?? "", input.actor]);
  const plan = planStockChange(product.stock, input.quantity);
  if (!plan.ok) throw new Error(plan.error);
  const change = await writeMovement(client, product, {
    delta: input.quantity, after: plan.after, kind: "restock",
    reason: input.supplier
      ? `Restock — ${input.supplier}` : "Restock",
    note: [input.batch ? `Batch ${input.batch}` : "",
      input.expiryDate ? `Expiry ${input.expiryDate}` : "",
      input.note ?? ""].filter(Boolean).join(" · "),
    actor: input.actor,
  });
  return { purchase: inserted.rows[0], change };
}

/**
 * Owner low-stock notification to every ADMIN_EMAILS address, in-app
 * (read on /admin/notifications). Call AFTER the transaction commits.
 * Never throws; unknown stock never reaches here.
 */
export async function notifyLowStockAlerts(
  alerts: (LowStockAlert | null | undefined)[],
): Promise<void> {
  const admins = adminEmailList();
  for (const alert of alerts) {
    if (!alert) continue;
    const title = alert.stock <= 0
      ? `Out of stock: ${alert.name} ${alert.weightGrams} gm`
      : `Low stock: ${alert.name} ${alert.weightGrams} gm — ${alert.stock} left`;
    for (const email of admins)
      await notify({
        email, title,
        body: `${alert.name} ${alert.weightGrams} gm is at ${alert.stock} ` +
          `(threshold ${alert.threshold}). Open /admin/inventory to restock.`,
      });
  }
}

/* ---------------- Inventory overview / report ---------------- */

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function getInventoryOverview() {
  const products = await query(
    `SELECT p.*,
       (SELECT COALESCE(SUM(oi.quantity),0)::int FROM order_items oi
          JOIN orders o ON o.id = oi.order_id
         WHERE oi.product_slug = p.slug
           AND o.created_at >= now() - interval '30 days'
           AND o.status NOT IN ('cancelled','refunded','returned')) AS sold_30d,
       lm.delta AS last_movement_delta, lm.kind AS last_movement_kind,
       lm.reason AS last_movement_reason, lm.stock_after AS last_movement_after,
       lm.created_at AS last_movement_at,
       lp.supplier AS last_restock_supplier, lp.quantity AS last_restock_qty,
       lp.unit_cost_paisa AS last_unit_cost_paisa,
       lp.created_at AS last_restock_at
     FROM products p
     LEFT JOIN LATERAL (
       SELECT delta, kind, reason, stock_after, created_at
         FROM stock_movements WHERE product_slug = p.slug
        ORDER BY created_at DESC, id DESC LIMIT 1) lm ON true
     LEFT JOIN LATERAL (
       SELECT supplier, quantity, unit_cost_paisa, created_at
         FROM purchases WHERE product_slug = p.slug
        ORDER BY created_at DESC, id DESC LIMIT 1) lp ON true
     ORDER BY p.weight_grams, p.name`);
  const rows = products.map((p: any) => ({
    ...p,
    low_stock_threshold: p.low_stock_threshold ?? 10,
    status: stockStatus(p.stock, p.low_stock_threshold ?? 10),
    sold30: p.sold_30d ?? 0,
    daysCover: daysCover(p.stock, p.sold_30d ?? 0),
  }));
  const movements = await query(
    "SELECT * FROM stock_movements ORDER BY created_at DESC, id DESC LIMIT 100");
  const purchases = await query(
    "SELECT * FROM purchases ORDER BY created_at DESC, id DESC LIMIT 50");
  return {
    products: rows,
    movements,
    purchases,
    lowStock: rows.filter((p: any) => p.status === "low" || p.status === "out"),
    summary: {
      total: rows.length,
      inStock: rows.filter((p: any) => p.status === "in").length,
      low: rows.filter((p: any) => p.status === "low").length,
      out: rows.filter((p: any) => p.status === "out").length,
      unknown: rows.filter((p: any) => p.status === "unknown").length,
    },
  };
}

export async function getStockHistory(slug: string) {
  const movements = await query(
    `SELECT * FROM stock_movements WHERE product_slug = $1
      ORDER BY created_at DESC, id DESC LIMIT 100`, [slug]);
  const purchases = await query(
    `SELECT * FROM purchases WHERE product_slug = $1
      ORDER BY created_at DESC, id DESC LIMIT 50`, [slug]);
  return { slug, movements, purchases };
}
