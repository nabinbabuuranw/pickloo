import type { OrderStatus } from "./order-status";

/** The only order data a staff screen needs. Deliberately narrower than
 * RealOrder: no email, no Clerk id, no unit prices, no coupon/discount. */
export interface StaffOrder {
  id: string;
  status: OrderStatus;
  paymentStatus: string;
  paymentMethod: string;
  customerName: string;
  phone: string;
  address: string;
  locality: string;
  municipality: string;
  district: string;
  ward: string;
  province: string;
  areaName: string;
  deliveryPaisa: number;
  deliveryFeeStatus: string;
  totalPaisa: number;
  instructions: string;
  createdAt: string;
  items: { lineKey: string; name: string; weightGrams: number; quantity: number }[];
  packing: { claimedBy: string; packedBy: string; packedAt: string | null; checked: string[] };
}

export interface StaffQueueResponse {
  orders: StaffOrder[];
  counts: { unassigned: number; mine: number; byStatus: Record<string, number> };
  me: { email: string; role: string };
}

/** Statuses still someone's job. Delivered/cancelled/refunded are done. */
export const STAFF_OPEN_STATUSES = [
  "pending", "confirmed", "processing", "packed", "shipped",
  "out_for_delivery", "return_requested",
] as const;

/** Staff move fulfilment forward only. Cancel/return/refund move money —
 * owner/finance only. */
export const STAFF_TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed"],
  confirmed: ["processing"],
  processing: ["packed"],
  packed: ["shipped"],
  shipped: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
  delivered: ["return_requested"],
};

export function staffCanTransition(from: string, to: string): boolean {
  return (STAFF_TRANSITIONS[from] ?? []).includes(to);
}
