import { randomInt } from "node:crypto";
import { getProductById } from "@/lib/products";
import type { RealOrderItem } from "@/lib/orders-shared";
import {
  resolveAreaDelivery,
  type DeliveryArea, type DeliveryFeeStatus,
} from "@/lib/delivery";

/**
 * Server-side pricing — the ONLY source of order totals. Client prices are
 * never trusted; items are re-priced from src/lib/products.ts.
 * Coupons come from the DB (admin-managed). No coupon is seeded or
 * hardcoded: DEMO10 placeholder was removed in Phase 1 pending owner
 * confirmation (any existing live DB row must be deactivated in admin).
 * Delivery: no fee is invented. priceOrder alone keeps delivery 0
 * (phone-confirmed); priceOrderWithDelivery prices from the owner's
 * delivery_areas row for the selected area id — the client never sends
 * a fee. While no area is active anywhere, delivery stays
 * phone-confirmed (legacy decision, see src/lib/delivery.ts).
 */
export interface CouponDef {
  code: string;
  type: "percent" | "fixed";
  value: number;
  minSubtotalPaisa: number;
  startsAt: string;
  expiresAt: string;
  /** Total redemptions allowed; null/undefined = unlimited. */
  usageLimit?: number | null;
  /** Redemptions per customer (account/phone/email); null = unlimited. */
  perCustomerLimit?: number | null;
}

export const COUPONS: CouponDef[] = [];

/**
 * Pure usage-limit check (enforced atomically in the order transaction).
 * Returns an error message, or "" when the redemption is allowed.
 */
export function couponLimitError(input: {
  usageLimit?: number | null;
  perCustomerLimit?: number | null;
  totalUsed: number;
  customerUsed: number;
}): string {
  if (input.usageLimit != null && input.totalUsed >= input.usageLimit)
    return "This coupon has reached its usage limit.";
  if (
    input.perCustomerLimit != null &&
    input.customerUsed >= input.perCustomerLimit
  )
    return "You have already used this coupon the maximum number of times.";
  return "";
}

export interface PricedOrder {
  items: RealOrderItem[];
  subtotalPaisa: number;
  discountPaisa: number;
  couponCode: string;
  couponError: string;
  deliveryPaisa: number;
  totalPaisa: number;
  /** Set by priceOrderWithDelivery; null/"" /"phone" in legacy mode. */
  deliveryAreaId: number | null;
  deliveryAreaName: string;
  deliveryZoneId: number | null;
  deliveryZoneName: string;
  deliveryFeeStatus: DeliveryFeeStatus;
}

export interface CatalogueEntry {
  slug: string;
  name: string;
  weightGrams: number;
  pricePaisa: number;
}

export function priceOrder(
  requested: { productId: string; quantity: number }[],
  couponCode = "",
  now: Date = new Date(),
  catalogue?: CatalogueEntry[],
  coupons: CouponDef[] = COUPONS,
): PricedOrder {
  if (requested.length === 0) throw new Error("Order has no items");
  const items: RealOrderItem[] = requested.map(({ productId, quantity }) => {
    const fromDb = catalogue?.find((c) => c.slug === productId);
    const product = fromDb
      ? { id: fromDb.slug, slug: fromDb.slug, name: fromDb.name,
          weightGrams: fromDb.weightGrams, pricePaisa: fromDb.pricePaisa }
      : getProductById(productId);
    if (!product) throw new Error(`Unknown product: ${productId}`);
    const qty = Math.min(99, Math.max(1, Math.floor(quantity)));
    return {
      productId: product.id,
      slug: product.slug,
      name: product.name,
      weightGrams: product.weightGrams,
      unitPricePaisa: product.pricePaisa,
      quantity: qty,
    };
  });
  const subtotalPaisa = items.reduce((s, i) => s + i.unitPricePaisa * i.quantity, 0);

  let discountPaisa = 0;
  let appliedCoupon = "";
  let couponError = "";
  const code = couponCode.trim().toUpperCase();
  if (code) {
    const coupon = coupons.find((c) => c.code === code);
    if (!coupon) couponError = "Coupon code not found.";
    else if (coupon.startsAt && new Date(coupon.startsAt) > now) couponError = "This coupon is not active yet.";
    else if (coupon.expiresAt && new Date(coupon.expiresAt) < now) couponError = "This coupon has expired.";
    else if (subtotalPaisa < coupon.minSubtotalPaisa)
      couponError = "Order subtotal is below this coupon's minimum.";
    else {
      discountPaisa =
        coupon.type === "percent"
          ? Math.floor((subtotalPaisa * Math.min(100, Math.max(0, coupon.value))) / 100)
          : Math.min(subtotalPaisa, coupon.value);
      if (discountPaisa > 0) appliedCoupon = coupon.code;
    }
  }

  const deliveryPaisa = 0; // confirmed by phone — never invent a fee
  return {
    items,
    subtotalPaisa,
    discountPaisa,
    couponCode: appliedCoupon,
    couponError,
    deliveryPaisa,
    totalPaisa: Math.max(0, subtotalPaisa - discountPaisa + deliveryPaisa),
    deliveryAreaId: null,
    deliveryAreaName: "",
    deliveryZoneId: null,
    deliveryZoneName: "",
    deliveryFeeStatus: "phone",
  };
}

/**
 * Price an order including per-location delivery. The area is looked
 * up by id in `areas` (DB rows loaded by the caller); fee, free-above,
 * min-order and COD rules all come from that row — any client-sent fee
 * is ignored because it is never an input. Throws (refuses the order)
 * for missing/inactive/mismatched areas, unserved districts once
 * configured, below-minimum subtotals, and COD where not allowed.
 */
export function priceOrderWithDelivery(
  requested: { productId: string; quantity: number }[],
  couponCode: string,
  now: Date,
  catalogue: CatalogueEntry[] | undefined,
  coupons: CouponDef[] | undefined,
  delivery: {
    district: string;
    areaId: number | null | undefined;
    paymentMethod: string;
    areas: DeliveryArea[];
    supportPhone?: string;
  },
): PricedOrder {
  const priced = priceOrder(requested, couponCode, now, catalogue, coupons);
  const resolved = resolveAreaDelivery({
    district: delivery.district,
    areaId: delivery.areaId,
    // Rule: free-delivery threshold is evaluated AFTER coupon discount.
    subtotalPaisa: Math.max(0, priced.subtotalPaisa - priced.discountPaisa),
    paymentMethod: delivery.paymentMethod,
    areas: delivery.areas,
    supportPhone: delivery.supportPhone,
  });
  if (resolved.error) throw new Error(resolved.error);
  return {
    ...priced,
    deliveryPaisa: resolved.feePaisa,
    totalPaisa: Math.max(
      0, priced.subtotalPaisa - priced.discountPaisa + resolved.feePaisa),
    deliveryAreaId: resolved.area?.id ?? null,
    deliveryAreaName: resolved.area
      ? `${resolved.area.areaName}, ${resolved.area.district}` : "",
    deliveryZoneId: resolved.area?.zoneId ?? null,
    deliveryZoneName: resolved.area?.zoneName ?? "",
    deliveryFeeStatus: resolved.status,
  };
}

/** Human-friendly order id, e.g. PKL-483920. */
export function generateOrderId(): string {
  return `PKL-${randomInt(100000, 1000000)}`;
}

export const ORDER_ID_RE = /^PKL-\d{6}$/;
