import { getProductById } from "./products";

export interface CartItem {
  productId: string;
  quantity: number;
  /**
   * Pre-order snapshot at add time (display/tagging only — the
   * server re-decides pre-order status from the locked product row
   * at checkout, so a stale flag can never create a fake pre-order).
   */
  preorder?: boolean;
  preorderDispatchDate?: string | null;
}

export const MAX_QUANTITY_PER_ITEM = 99;

export function clampQuantity(
  quantity: number, maxQuantity: number = MAX_QUANTITY_PER_ITEM,
): number {
  const cap = Math.max(0, Math.min(MAX_QUANTITY_PER_ITEM, Math.floor(maxQuantity)));
  if (!Number.isFinite(quantity)) return Math.min(1, cap);
  return Math.min(cap, Math.max(1, Math.floor(quantity)));
}

/** Pure cart operations — unit-tested in tests/cart.test.ts. */
/**
 * Add to cart, capped at maxQuantity when real stock is counted
 * (Prompt 6). maxQuantity 0 (out of stock) adds nothing.
 */
export function addItem(
  items: CartItem[], productId: string, quantity = 1,
  maxQuantity: number = MAX_QUANTITY_PER_ITEM,
  snapshot?: { preorder?: boolean; preorderDispatchDate?: string | null },
): CartItem[] {
  if (maxQuantity <= 0) return items;
  const existing = items.find((i) => i.productId === productId);
  if (existing) {
    return items.map((i) =>
      i.productId === productId
        ? {
            ...i,
            quantity: clampQuantity(i.quantity + quantity, maxQuantity),
            ...(snapshot
              ? { preorder: Boolean(snapshot.preorder),
                  preorderDispatchDate: snapshot.preorderDispatchDate ?? null }
              : {}),
          }
        : i,
    );
  }
  return [...items, {
    productId,
    quantity: clampQuantity(quantity, maxQuantity),
    ...(snapshot
      ? { preorder: Boolean(snapshot.preorder),
          preorderDispatchDate: snapshot.preorderDispatchDate ?? null }
      : {}),
  }];
}

export function setItemQuantity(
  items: CartItem[], productId: string, quantity: number,
  maxQuantity: number = MAX_QUANTITY_PER_ITEM,
): CartItem[] {
  if (quantity <= 0 || maxQuantity <= 0)
    return items.filter((i) => i.productId !== productId);
  return items.map((i) =>
    i.productId === productId
      ? { ...i, quantity: clampQuantity(quantity, maxQuantity) } : i,
  );
}

export function removeItem(items: CartItem[], productId: string): CartItem[] {
  return items.filter((i) => i.productId !== productId);
}

export interface CartLine {
  productId: string;
  name: string;
  weightGrams: number;
  unitPricePaisa: number;
  quantity: number;
  lineTotalPaisa: number;
  isPreorder: boolean;
  preorderDispatchDate: string | null;
}

export function cartLines(items: CartItem[]): CartLine[] {
  const lines: CartLine[] = [];
  for (const item of items) {
    const product = getProductById(item.productId);
    if (!product) continue; // stale localStorage entry for a removed product
    lines.push({
      productId: product.id,
      name: product.name,
      weightGrams: product.weightGrams,
      unitPricePaisa: product.pricePaisa,
      quantity: item.quantity,
      lineTotalPaisa: product.pricePaisa * item.quantity,
      isPreorder: Boolean(item.preorder),
      preorderDispatchDate: item.preorderDispatchDate ?? null,
    });
  }
  return lines;
}

export function cartSubtotalPaisa(items: CartItem[]): number {
  return cartLines(items).reduce((sum, line) => sum + line.lineTotalPaisa, 0);
}

export function cartItemCount(items: CartItem[]): number {
  return cartLines(items).reduce((sum, line) => sum + line.quantity, 0);
}

/** Savings vs. the (pending-confirmation) original prices, in paisa. */
export function cartSavingsPaisa(items: CartItem[]): number {
  let savings = 0;
  for (const item of items) {
    const product = getProductById(item.productId);
    if (!product) continue;
    savings += Math.max(0, product.originalPricePaisa - product.pricePaisa) * item.quantity;
  }
  return savings;
}
