/** Role-based access control (pure, unit-tested). Shared by API + UI. */
export const STAFF_ROLES = [
  "super_admin", "staff", "support", "inventory", "delivery", "finance",
] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export const MODULES = [
  "admin", "staff", "support", "inventory", "delivery", "finance",
] as const;
export type Module = (typeof MODULES)[number];

export const ROLE_MODULES: Record<StaffRole, Module[]> = {
  super_admin: ["admin", "staff", "support", "inventory", "delivery", "finance"],
  staff: ["staff"],
  support: ["support"],
  inventory: ["inventory"],
  delivery: ["delivery"],
  finance: ["finance"],
};
export const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: "Super Admin", staff: "Staff", support: "Customer Support",
  inventory: "Inventory", delivery: "Delivery", finance: "Finance",
};
export function canAccessModule(
  role: StaffRole | null | undefined, module: Module,
): boolean {
  return Boolean(role && ROLE_MODULES[role].includes(module));
}
export function modulesForRole(role: StaffRole | null | undefined): Module[] {
  return role ? [...ROLE_MODULES[role]] : [];
}
export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

/** Delivery status <-> order status synchronisation (pure). */
export const DELIVERY_STATUSES = [
  "pending", "assigned", "picked_up", "out_for_delivery", "delivered", "failed",
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];
export function orderStatusForDelivery(status: DeliveryStatus): string | null {
  switch (status) {
    case "picked_up": return "shipped";
    case "out_for_delivery": return "out_for_delivery";
    case "delivered": return "delivered";
    default: return null; // pending/assigned/failed: order status unchanged
  }
}
export function deliveryStatusForOrder(orderStatus: string): DeliveryStatus | null {
  switch (orderStatus) {
    case "shipped": return "picked_up";
    case "out_for_delivery": return "out_for_delivery";
    case "delivered": return "delivered";
    default: return null;
  }
}

/** Stock adjustment math: never below zero; unknown (null) stays unknown unless set. */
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

export const LOW_STOCK_THRESHOLD = 10;
export function isLowStock(stock: number | null): boolean {
  return stock !== null && stock <= LOW_STOCK_THRESHOLD;
}

/** Finance totals (paisa). Revenue = COD collected; net = collected - refunds - expenses. */
export function financeTotals(input: {
  collectedPaisa: number; refundedPaisa: number; expensesPaisa: number;
  pendingCodPaisa: number;
}) {
  return {
    ...input,
    netPaisa: input.collectedPaisa - input.refundedPaisa - input.expensesPaisa,
  };
}

/** Minimal RFC-4180 CSV builder (pure, tested). */
export function toCsv(headers: string[], rows: (string | number | null)[][]): string {
  const esc = (v: string | number | null) => {
    const s = v === null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n") + "\n";
}
