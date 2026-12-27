/**
 * Shop sort ids — shared by the server shop page (validating ?sort=)
 * and the client ShopBrowser. Must stay framework-free (no "use
 * client"): a server component calling a client-module function
 * throws at runtime ("Attempted to call isSortId() from the server
 * but isSortId is on the client") and the shop page error-boundaries.
 */
export type SortId =
  | "featured" | "price-asc" | "price-desc"
  | "weight-asc" | "weight-desc" | "name";

export const SORT_IDS: SortId[] = [
  "featured", "price-asc", "price-desc", "weight-asc", "weight-desc", "name",
];

export function isSortId(v: string | undefined): v is SortId {
  return SORT_IDS.includes(v as SortId);
}
