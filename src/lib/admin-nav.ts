import type { Permission } from "@/lib/demo-db";

/**
 * Admin sidebar structure (owner-specified 2026-12-27). The first four
 * groups match the owner's list exactly (labels + order); pre-existing
 * working routes that are not in that list stay reachable under System
 * instead of being deleted. Pure data so tests can assert completeness
 * (every href has a page file) without rendering the shell.
 */
export interface AdminNavItem {
  href: string;
  label: string;
  permission: Permission | null;
}
export interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/admin/dashboard", label: "Dashboard", permission: null },
      { href: "/admin/notifications", label: "Notifications", permission: "notifications:read" },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", permission: "orders:read" },
      { href: "/admin/payments", label: "Payments", permission: "payments:read" },
      { href: "/admin/returns", label: "Returns", permission: "returns:write" },
      { href: "/admin/customers", label: "Customers", permission: "customers:read" },
      { href: "/admin/coupons", label: "Coupons", permission: "coupons:write" },
      { href: "/admin/offers", label: "Offers & pins", permission: "promotions:write" },
      { href: "/admin/policy", label: "Policy & about", permission: "pages:write" },
    ],
  },
  {
    label: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", permission: "products:write" },
      { href: "/admin/inventory", label: "Inventory", permission: "inventory:write" },
      { href: "/admin/categories", label: "Categories", permission: "categories:write" },
      { href: "/admin/gallery", label: "Gallery", permission: "content:write" },
      { href: "/admin/brands", label: "Brands", permission: "content:write" },
      { href: "/admin/collections", label: "Collections", permission: "products:write" },
    ],
  },
  {
    label: "Store",
    items: [
      { href: "/admin/content", label: "Content", permission: "content:write" },
      { href: "/admin/reviews", label: "Reviews", permission: "reviews:moderate" },
      { href: "/admin/support", label: "Support", permission: "support:write" },
      { href: "/admin/shipping", label: "Shipping", permission: "delivery:write" },
      { href: "/admin/settings", label: "Settings", permission: "settings:write" },
      { href: "/admin/audit-logs", label: "Audit log", permission: "audit:read" },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/admin", label: "Overview", permission: null },
      { href: "/admin/preorders", label: "Pre-orders", permission: "orders:read" },
      { href: "/admin/refunds", label: "Refunds", permission: "refunds:write" },
      { href: "/admin/tickets", label: "Tickets", permission: "support:write" },
      { href: "/admin/delivery", label: "Delivery settings", permission: "delivery:write" },
      { href: "/admin/zones", label: "Delivery Zones", permission: "delivery:write" },
      { href: "/admin/banners", label: "Banners", permission: "banners:write" },
      { href: "/admin/promotions", label: "Promotions", permission: "promotions:write" },
      { href: "/admin/pages", label: "Pages & FAQ", permission: "pages:write" },
      { href: "/admin/staff", label: "Staff", permission: "staff:read" },
      { href: "/admin/roles", label: "Roles", permission: "roles:read" },
      { href: "/admin/reports", label: "Reports", permission: "reports:read" },
      { href: "/admin/analytics", label: "Analytics", permission: "analytics:read" },
      { href: "/admin/launch", label: "Launch", permission: null },
      { href: "/admin/launch-readiness", label: "Launch readiness", permission: null },
      { href: "/admin/setup", label: "Owner setup", permission: "settings:write" },
    ],
  },
];

/** Flat [href, label, permission] list (legacy shape used by the shell). */
export const ADMIN_NAV: [string, string, Permission | null][] =
  ADMIN_NAV_GROUPS.flatMap((g) =>
    g.items.map((i): [string, string, Permission | null] =>
      [i.href, i.label, i.permission]),
  );
