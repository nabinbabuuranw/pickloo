import type { OrderStatus } from "./order-status";

/** Real (database) order shape returned by the order APIs. Money = paisa. */
export interface RealOrderItem {
  productId: string;
  slug: string;
  name: string;
  weightGrams: number;
  unitPricePaisa: number;
  quantity: number;
  /** Stock was not counted when ordered (nothing deducted). */
  stockUnknown?: boolean;
  stockDeducted?: boolean;
  stockRestored?: boolean;
  /** Server-decided pre-order line (stock allocated later, COD only). */
  isPreorder?: boolean;
  preorderDispatchDate?: string | null;
  preorderAllocated?: boolean;
}

export interface RealOrder {
  id: string;
  clerkUserId: string | null;
  customerName: string;
  phone: string;
  email: string;
  province: string;
  district: string;
  municipality: string;
  ward: string;
  city: string;
  locality: string;
  address: string;
  instructions: string;
  items: RealOrderItem[];
  /** True when any line is a pre-order. */
  hasPreorder?: boolean;
  subtotalPaisa: number;
  discountPaisa: number;
  couponCode: string;
  /** Fee charged online in paisa (0 when phone-confirmed or free). */
  deliveryPaisa: number;
  /** phone = confirmed by phone, charged = area fee in total, free = threshold met. */
  deliveryFeeStatus?: "phone" | "charged" | "free";
  deliveryZoneName?: string;
  /** Per-location delivery area snapshot (Prompt 15). */
  deliveryAreaId?: number | null;
  deliveryAreaName?: string;
  totalPaisa: number;
  status: OrderStatus;
  paymentMethod: "cod" | "esewa" | "khalti" | "fonepay";
  paymentStatus: "pending" | "payment_pending" | "paid" | "failed" | "collected" | "refunded";
  notes: string;
  history: { status: OrderStatus; at: string; note: string }[];
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
  archivedBy?: string | null;
  claimedAt?: string | null;
  claimedVia?: string | null;
}

export interface RealAddress {
  id: string;
  label: string;
  province: string;
  district: string;
  municipality: string;
  ward: string;
  city: string;
  locality: string;
  address: string;
  isDefault: boolean;
}

export interface RealTicket {
  id: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  orderId: string;
  assignedTo?: string;
  messages: { author: string; body: string; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

/**
 * One delivery line for invoices, order pages and admin. Reads the
 * snapshot stored on the order, never the current area table, so a later
 * price change cannot rewrite an old order.
 */
export function deliveryChargeLabel(order: {
  deliveryPaisa?: number | null;
  deliveryFeeStatus?: "phone" | "charged" | "free";
  deliveryAreaName?: string;
  deliveryZoneName?: string;
}): string {
  const where = order.deliveryAreaName || order.deliveryZoneName || "";
  if (order.deliveryFeeStatus === "free")
    return `Free delivery${where ? ` (${where})` : ""}`;
  if (order.deliveryFeeStatus === "charged")
    return `Rs. ${((order.deliveryPaisa ?? 0) / 100).toLocaleString("en-IN")}${where ? ` (${where})` : ""}`;
  return "Confirmed by phone";
}
