import type { OrderStatus } from "./order-status";

/** Real (database) order shape returned by the order APIs. Money = paisa. */
export interface RealOrderItem {
  productId: string;
  slug: string;
  name: string;
  weightGrams: number;
  unitPricePaisa: number;
  quantity: number;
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
  subtotalPaisa: number;
  discountPaisa: number;
  couponCode: string;
  /** 0 = no delivery fee charged online; confirmed by phone. */
  deliveryPaisa: number;
  totalPaisa: number;
  status: OrderStatus;
  paymentMethod: "cod";
  paymentStatus: "pending" | "collected" | "refunded";
  notes: string;
  history: { status: OrderStatus; at: string; note: string }[];
  createdAt: string;
  updatedAt: string;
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
