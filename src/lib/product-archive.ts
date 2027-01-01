import type { StaffRole } from "./roles";

/**
 * Product archive + price-change rules (pure, unit-tested).
 *
 * Archive is the only "delete" a product gets: the row, its order
 * history and its stock ledger stay; the storefront hides it and its
 * old URL redirects (default /shop). There is no permanent delete.
 */
export const DEFAULT_PRODUCT_REDIRECT = "/shop";
export const MAX_REDIRECT_LENGTH = 500;

/**
 * Normalise an archive redirect target. Only same-site absolute paths
 * are allowed (no scheme, no protocol-relative //host, no backslash
 * tricks, no whitespace/control chars) so an archived product URL can
 * never become an open redirect. Empty input -> the /shop default.
 * Returns null when the value is present but invalid.
 */
export function normalizeRedirectTo(
  value: unknown,
): string | null {
  if (value === undefined || value === null) return DEFAULT_PRODUCT_REDIRECT;
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v) return DEFAULT_PRODUCT_REDIRECT;
  if (v.length > MAX_REDIRECT_LENGTH) return null;
  if (!v.startsWith("/") || v.startsWith("//")) return null;
  if (/[\s\\\u0000-\u001f\u007f]/.test(v)) return null;
  // A redirect back to an archived product page would loop; /products/*
  // is allowed only as a deliberate "replaced by" target, so keep it,
  // but never allow a bare scheme-like or fragment-only path.
  if (v === "/" || v.startsWith("/#")) return v === "/" ? v : null;
  return v;
}

export function isValidRedirectTo(value: unknown): boolean {
  return normalizeRedirectTo(value) !== null;
}

export interface ArchivableProduct {
  archived_at?: string | Date | null;
  archivedAt?: string | Date | null;
  is_active?: boolean;
  isActive?: boolean;
}

export function isArchivedProduct(p: ArchivableProduct | null | undefined): boolean {
  return Boolean(p && (p.archived_at ?? p.archivedAt));
}

/** Storefront visibility: active AND not archived (both must hold). */
export function isStorefrontVisible(p: ArchivableProduct): boolean {
  const active = p.is_active ?? p.isActive;
  return active === true && !isArchivedProduct(p);
}

export interface PriceFields {
  pricePaisa?: number | null;
  compareAtPaisa?: number | null;
}
export interface PriceRow {
  price_paisa?: number | null;
  compare_at_paisa?: number | null;
}

/**
 * Price changes are super_admin only. Creating a product sets its
 * price, so that counts too. Re-saving the SAME price (the admin form
 * posts the whole record) is not a change and stays allowed for any
 * role that may edit the product at all.
 * Returns an error message, or null when allowed.
 */
export function priceChangeError(
  role: StaffRole | null | undefined,
  change: PriceFields,
  before: PriceRow | null,
): string | null {
  const priceChanged =
    change.pricePaisa !== undefined && change.pricePaisa !== null &&
    (before === null || Number(before.price_paisa) !== change.pricePaisa);
  const compareChanged =
    change.compareAtPaisa !== undefined &&
    (before === null ||
      (before.compare_at_paisa ?? null) !== (change.compareAtPaisa ?? null));
  if (!priceChanged && !compareChanged) return null;
  if (role === "super_admin") return null;
  return "Only the super admin (owner) can change product prices.";
}

/** Archive/restore are owner actions, same gate as price changes. */
export function archiveActionError(
  role: StaffRole | null | undefined,
): string | null {
  return role === "super_admin"
    ? null
    : "Only the super admin (owner) can archive or restore products.";
}
