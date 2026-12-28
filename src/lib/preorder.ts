import { maxQuantityForStock, UNKNOWN_STOCK_CAP } from "./stock";

/**
 * Pre-orders (pure logic, shared by storefront + server).
 *
 * Rules:
 * - A product can be pre-ordered ONLY when counted stock is 0 AND the
 *   owner enabled allow_preorder for it. The button morphs from
 *   "Out of Stock" (disabled) to "Pre-order" (enabled).
 * - Pre-order lines cap at 10 jars, are Cash-on-Delivery only, and
 *   never touch stock at order time. Stock is deducted exactly once
 *   later, when admin allocates arrived stock to the pre-order.
 * - Unknown stock (NULL) keeps the existing behaviour: purchasable,
 *   cap 10, never labelled a pre-order, never claimed in stock.
 * - The client flag is display/snapshot only; the server re-derives
 *   pre-order status from the locked product row at order time.
 */
export const PREORDER_MAX_QUANTITY = 10;

export type PurchaseStateKind =
  | "in-stock" | "low" | "out-preorder" | "out" | "unknown";

export interface PurchaseState {
  kind: PurchaseStateKind;
  purchasable: boolean;
  isPreorder: boolean;
  maxQuantity: number;
  /** Primary button label for the idle state. */
  label: string;
  /** Badge copy, or null when no badge should show. */
  badge: string | null;
  dispatchDate: string | null;
}

export interface PurchaseInput {
  stock: number | null | undefined;
  lowStockThreshold?: number;
  allowPreorder?: boolean | null;
  preorderDispatchDate?: string | null;
}

/** Normalise a DB date (Date object or ISO string) to YYYY-MM-DD. */
export function normaliseDispatchDate(
  value: string | Date | null | undefined,
): string | null {
  if (!value) return null;
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return m ? m[1] : null;
}

/** "2027-01-05" -> "5 Jan 2027" (UTC, no timezone drift). */
export function formatPreorderDate(value: string | null | undefined): string | null {
  const iso = normaliseDispatchDate(value);
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  if (!months[m - 1] || d < 1 || d > 31) return iso;
  return `${d} ${months[m - 1]} ${y}`;
}

export function preorderBadge(dispatchDate: string | null | undefined): string {
  const formatted = formatPreorderDate(dispatchDate);
  return formatted ? `Pre-order · dispatch by ${formatted}` : "Pre-order";
}

export function purchaseState(input: PurchaseInput): PurchaseState {
  const dispatchDate = normaliseDispatchDate(input.preorderDispatchDate);
  const threshold = input.lowStockThreshold ?? 10;
  const { stock } = input;
  if (stock === null || stock === undefined)
    return {
      kind: "unknown", purchasable: true, isPreorder: false,
      maxQuantity: Math.min(UNKNOWN_STOCK_CAP, PREORDER_MAX_QUANTITY),
      label: "Add to Cart", badge: null, dispatchDate,
    };
  if (stock <= 0) {
    if (input.allowPreorder)
      return {
        kind: "out-preorder", purchasable: true, isPreorder: true,
        maxQuantity: PREORDER_MAX_QUANTITY,
        label: "Pre-order", badge: preorderBadge(dispatchDate), dispatchDate,
      };
    return {
      kind: "out", purchasable: false, isPreorder: false,
      maxQuantity: 0, label: "Out of Stock", badge: "Out of stock", dispatchDate,
    };
  }
  if (stock <= threshold)
    return {
      kind: "low", purchasable: true, isPreorder: false,
      maxQuantity: maxQuantityForStock(stock),
      label: "Add to Cart", badge: `Only ${stock} left`, dispatchDate,
    };
  return {
    kind: "in-stock", purchasable: true, isPreorder: false,
    maxQuantity: maxQuantityForStock(stock),
    label: "Add to Cart", badge: "In stock", dispatchDate,
  };
}

/** Pre-orders are COD only — online payment is refused, never faked. */
export function preorderCodError(
  hasPreorder: boolean,
  paymentMethod: string,
): string | null {
  if (!hasPreorder || paymentMethod === "cod") return null;
  return "Pre-orders are Cash on Delivery only — please choose Cash on Delivery and pay when your order arrives.";
}

export interface PreorderCartSummary {
  hasPreorder: boolean;
  hasRegular: boolean;
  mixed: boolean;
  /** Customer-facing copy, or null for a plain in-stock cart. */
  copy: string | null;
}

export function cartPreorderSummary(
  lines: { isPreorder?: boolean; preorder?: boolean }[],
): PreorderCartSummary {
  const hasPreorder = lines.some((l) => l.isPreorder || l.preorder);
  const hasRegular = lines.some((l) => !(l.isPreorder || l.preorder));
  const mixed = hasPreorder && hasRegular;
  return {
    hasPreorder, hasRegular, mixed,
    copy: mixed
      ? "This cart mixes in-stock and pre-order jars. Pre-order jars dispatch when the next batch is ready — we will call you to confirm, and pre-orders are Cash on Delivery only."
      : hasPreorder
        ? "Pre-order: your jars dispatch when the next batch is ready. We will call you to confirm — Cash on Delivery only, nothing to pay now."
        : null,
  };
}

/**
 * Allocation plan (admin, when stock arrives): deduct exactly once.
 * Already-allocated, cancelled/refunded/returned orders, unknown or
 * insufficient stock never deduct.
 */
export function planPreorderAllocation(input: {
  isPreorder: boolean;
  allocated: boolean;
  orderStatus: string;
  stock: number | null;
  quantity: number;
  productName?: string;
}):
  | { ok: true; alreadyAllocated: false; after: number }
  | { ok: true; alreadyAllocated: true }
  | { ok: false; error: string } {
  if (!input.isPreorder)
    return { ok: false, error: "This order line is not a pre-order." };
  if (input.allocated) return { ok: true, alreadyAllocated: true };
  if (["cancelled", "refunded", "returned"].includes(input.orderStatus))
    return { ok: false, error: `Cannot allocate stock to a ${input.orderStatus} order.` };
  if (input.stock === null)
    return { ok: false, error: "Stock is not counted yet — set the stock count first, then allocate." };
  if (input.stock < input.quantity)
    return {
      ok: false,
      error: `Only ${input.stock} × ${input.productName ?? "this item"} in stock — ${input.quantity} needed for this pre-order. Restock first.`,
    };
  return { ok: true, alreadyAllocated: false, after: input.stock - input.quantity };
}
