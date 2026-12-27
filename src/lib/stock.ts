/**
 * Stock management (Prompt 6) — pure logic shared by server + UI.
 *
 * Invariants:
 * - stock === null means "not counted yet" (unknown). Never invent a
 *   number, never alert on it, never claim availability from it.
 * - Every real stock change is ledger-first: one stock_movements row
 *   with product, variant, delta, kind, reason, note, actor and the
 *   resulting balance (stock_after). See src/lib/server/stock.ts.
 * - Low-stock alert dedupe: alert only when a movement CROSSES from
 *   above the threshold to at/below it (including first count from
 *   unknown landing low), plus a sale that takes stock to exactly 0.
 *   Repeated movements while already low do not re-alert.
 */

export const DEFAULT_LOW_STOCK_THRESHOLD = 10;
/** Hard per-line cap while stock is uncounted (NULL): never sell more. */
export const UNKNOWN_STOCK_CAP = 10;

export const STOCK_MOVEMENT_KINDS = [
  "opening", "sale", "cancel", "return", "manual", "restock",
  "damage", "correction",
] as const;
export type StockMovementKind = (typeof STOCK_MOVEMENT_KINDS)[number];

export function isStockMovementKind(v: unknown): v is StockMovementKind {
  return typeof v === "string" &&
    (STOCK_MOVEMENT_KINDS as readonly string[]).includes(v);
}

export type StockStatus = "in" | "low" | "out" | "unknown";

export function stockStatus(
  stock: number | null | undefined,
  threshold: number = DEFAULT_LOW_STOCK_THRESHOLD,
): StockStatus {
  if (stock === null || stock === undefined) return "unknown";
  if (stock <= 0) return "out";
  if (stock <= threshold) return "low";
  return "in";
}

export function isLowStock(
  stock: number | null | undefined,
  threshold: number = DEFAULT_LOW_STOCK_THRESHOLD,
): boolean {
  const s = stockStatus(stock, threshold);
  return s === "low" || s === "out";
}

/** Storefront label: null = unknown stock, never claim availability. */
export function storefrontStockLabel(
  stock: number | null | undefined,
  threshold: number = DEFAULT_LOW_STOCK_THRESHOLD,
): string | null {
  const s = stockStatus(stock, threshold);
  if (s === "out") return "Out of stock";
  if (s === "low") return `Only ${stock} left`;
  if (s === "in") return "In stock";
  return "Availability to confirm";
}

/** Max selectable quantity: real stock when counted, else hard cap 10. */
export function maxQuantityForStock(
  stock: number | null | undefined,
  cap = 99,
): number {
  if (stock === null || stock === undefined)
    return Math.min(cap, UNKNOWN_STOCK_CAP);
  return Math.max(0, Math.min(cap, stock));
}

export function capQuantityForStock(
  quantity: number,
  stock: number | null | undefined,
  cap = 99,
): number {
  return Math.min(Math.max(0, Math.floor(quantity) || 0),
    maxQuantityForStock(stock, cap));
}

/**
 * Stock adjustment math: never below zero; unknown (null) stays unknown
 * unless stock is added (first count) — removing from unknown is an error.
 */
export function adjustedStock(
  current: number | null, delta: number,
): { ok: true; stock: number } | { ok: false; error: string } {
  if (!Number.isInteger(delta) || delta === 0)
    return { ok: false, error: "Adjustment must be a non-zero whole number." };
  if (current === null) {
    if (delta < 0)
      return { ok: false, error: "Stock is not set yet — add stock first (stock in)." };
    return { ok: true, stock: delta };
  }
  const next = current + delta;
  if (next < 0)
    return { ok: false, error: `Only ${current} in stock; cannot remove ${-delta}.` };
  return { ok: true, stock: next };
}

export interface StockChangePlan {
  ok: true;
  before: number | null;
  after: number | null;
  delta: number;
}

/** Plan a delta movement. allowZero only for opening counts of 0. */
export function planStockChange(
  current: number | null,
  delta: number,
  opts: { allowZero?: boolean } = {},
): StockChangePlan | { ok: false; error: string } {
  if (opts.allowZero && delta === 0 && current === null)
    return { ok: true, before: null, after: 0, delta: 0 };
  const result = adjustedStock(current, delta);
  if (!result.ok) return result;
  return { ok: true, before: current, after: result.stock, delta };
}

/**
 * Plan setting an absolute stock level (admin product edit / opening).
 * Returns delta=null when nothing changes (no movement needed).
 * Setting null clears back to unknown: delta removes the counted balance
 * and the resulting balance is null.
 */
export function planSetStock(
  current: number | null,
  target: number | null,
): { ok: true; changed: false } | (StockChangePlan & { changed: true }) |
  { ok: false; error: string } {
  if (target !== null && (!Number.isInteger(target) || target < 0))
    return { ok: false, error: "Stock must be a whole number of 0 or more, or blank for unknown." };
  if (current === target) return { ok: true, changed: false };
  if (target === null)
    return { ok: true, changed: true, before: current, after: null,
      delta: -(current ?? 0) };
  return { ok: true, changed: true, before: current, after: target,
    delta: target - (current ?? 0) };
}

/**
 * Plan a sale deduction. Unknown stock: order proceeds, nothing is
 * deducted, and the item is marked stock_unknown. Counted stock below
 * the quantity rejects the order (out of stock / only N left).
 */
export function planSaleDeduction(
  stock: number | null,
  quantity: number,
  productName = "This item",
):
  | { ok: true; deducted: boolean; unknown: boolean; before: number | null; after: number | null }
  | { ok: false; error: string } {
  if (stock === null) {
    if (quantity > UNKNOWN_STOCK_CAP)
      return { ok: false, error: `Only ${UNKNOWN_STOCK_CAP} × ${productName} per order while availability is being confirmed. Please reduce the quantity or call us for a larger order.` };
    return { ok: true, deducted: false, unknown: true, before: null, after: null };
  }
  if (stock < quantity)
    return {
      ok: false,
      error: stock <= 0
        ? `${productName} is out of stock.`
        : `Only ${stock} × ${productName} left in stock.`,
    };
  return { ok: true, deducted: true, unknown: false,
    before: stock, after: stock - quantity };
}

/** Restore exactly once: only what was deducted and not yet restored. */
export function shouldRestoreStock(item: {
  stockDeducted: boolean; stockRestored: boolean;
}): boolean {
  return item.stockDeducted && !item.stockRestored;
}

/**
 * Low-stock alert rule (see header): crossing into low/out alerts once;
 * a sale to exactly 0 always alerts; unknown (null) never alerts.
 */
export function shouldAlertLowStock(input: {
  before: number | null;
  after: number | null;
  threshold?: number;
  kind: StockMovementKind;
}): boolean {
  const threshold = input.threshold ?? DEFAULT_LOW_STOCK_THRESHOLD;
  if (input.after === null || input.after > threshold) return false;
  if (input.before === null) return true; // first count lands low/out
  if (input.before > threshold) return true; // crossed into low/out
  return input.kind === "sale" && input.after === 0 && input.before > 0;
}

/** Estimated days of cover from the last 30 days of sales. */
export function daysCover(
  stock: number | null | undefined,
  sold30: number,
): number | null {
  if (stock === null || stock === undefined || sold30 <= 0) return null;
  return Math.round((stock / (sold30 / 30)) * 10) / 10;
}
