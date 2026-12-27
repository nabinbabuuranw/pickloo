/**
 * Order statuses + transitions (master prompt Phase 4, 2026-12-27).
 * Shared by the demo data layer, server order APIs and UI so the
 * 11-status flow is enforced identically everywhere.
 */
/** Master-prompt order statuses (Phase 4, 2026-12-27). Snake-case values
 * mirror the Supabase schema check constraint; labels are display text. */
export type OrderStatus =
  | "pending" | "confirmed" | "processing" | "packed" | "shipped"
  | "out_for_delivery" | "delivered" | "cancelled"
  | "return_requested" | "returned" | "refunded";
export const ORDER_STATUSES: OrderStatus[] = [
  "pending","confirmed","processing","packed","shipped","out_for_delivery",
  "delivered","cancelled","return_requested","returned","refunded",
];
export const ORDER_STATUS_LABELS: Record<OrderStatus,string> = {
  pending:"Pending", confirmed:"Confirmed", processing:"Processing",
  packed:"Packed", shipped:"Shipped", out_for_delivery:"Out for Delivery",
  delivered:"Delivered", cancelled:"Cancelled",
  return_requested:"Return Requested", returned:"Returned", refunded:"Refunded",
};
/** Forward fulfilment flow shown as timeline steps. */
export const ORDER_FLOW: OrderStatus[] = [
  "pending","confirmed","processing","packed","shipped","out_for_delivery","delivered",
];
/** Allowed order transitions (pure, unit-tested). Cancel only before
 * dispatch; returns only after delivery; cancelled/refunded are terminal. */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed","cancelled"],
  confirmed: ["processing","cancelled"],
  processing: ["packed","cancelled"],
  packed: ["shipped","cancelled"],
  shipped: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
  delivered: ["return_requested"],
  cancelled: [],
  return_requested: ["returned"],
  returned: ["refunded"],
  refunded: [],
};
export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}
export function nextOrderStatuses(from: OrderStatus): OrderStatus[] {
  return [...ORDER_TRANSITIONS[from]];
}
export function canCustomerCancel(status: OrderStatus): boolean {
  return status === "pending" || status === "confirmed";
}
export function canCustomerRequestReturn(status: OrderStatus): boolean {
  return status === "delivered";
}
/** Map pre-Phase-4 persisted demo statuses onto the new set. */
export function normaliseOrderStatus(raw: string): OrderStatus {
  if (raw === "dispatched") return "shipped";
  return (ORDER_STATUSES as string[]).includes(raw) ? raw as OrderStatus : "pending";
}
