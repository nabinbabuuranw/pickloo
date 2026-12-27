/**
 * Verified seed data for the DB-backed admin modules (2026-12-27).
 * Only facts already verified on the storefront are seeded; offers,
 * collections and returns start empty — the owner creates them in admin.
 * Pure data (no DB import) so unit tests can assert the seed contract.
 */

/** CMS blocks seeded empty + unpublished; storefront static copy is the
 *  fallback until the owner publishes real text in /admin/content. */
export const CONTENT_SEED: { key: string; title: string }[] = [
  { key: "hero", title: "Homepage hero" },
  { key: "faq", title: "FAQ intro" },
  { key: "contact", title: "Contact page" },
  { key: "footer", title: "Footer note" },
  { key: "about", title: "About Pickloo" },
  { key: "policies", title: "Policies" },
];

/** Content keys the Policy & about editor manages. */
export const POLICY_CONTENT_KEYS = ["about", "policies"] as const;
/** Content keys the Content (CMS) editor manages. */
export const CMS_CONTENT_KEYS = ["hero", "faq", "contact", "footer"] as const;

/** The one verified brand. Tagline is the owner's label text verbatim. */
export const BRAND_SEED = {
  slug: "pickloo",
  name: "Pickloo",
  tagline: "WE MAKE EVERYDAY FOOD EXCITING",
  description: "",
  logoUrl: "/images/pickloo/logo-pickloo.jpg",
} as const;

/** Verified store settings (same facts as src/lib/site.ts). COD is the
 *  current payment method; no online gateway is claimed. */
export const STORE_SETTINGS_SEED = {
  storeName: "PICKLOO",
  email: "iconiquepickloo@gmail.com",
  phone: "+977 9716311232",
  address: "Inaruwa-1, Sunsari, Nepal",
  codEnabled: true,
  onlinePaymentsNote: "",
} as const;

/**
 * Existing owner photos in public/images/pickloo/ (12 files on disk),
 * seeded into the gallery with neutral captions. URL-only: there is no
 * upload storage yet, new images are added by URL/path in admin.
 */
export const GALLERY_SEED: { url: string; caption: string }[] = [
  { url: "/images/pickloo/hero-three-jars.jpg", caption: "Pickloo chicken pickle jars" },
  { url: "/images/pickloo/product-250g.jpg", caption: "Pickloo 250g jar" },
  { url: "/images/pickloo/product-500g.jpg", caption: "Pickloo 500g jar" },
  { url: "/images/pickloo/product-1000g.jpg", caption: "Pickloo 1000g jar" },
  { url: "/images/pickloo/jar-250g.jpg", caption: "Pickloo jar with maroon cloth cover" },
  { url: "/images/pickloo/jar-and-bowl.jpg", caption: "Pickloo jar beside a bowl of chicken pickle" },
  { url: "/images/pickloo/dal-bhat-pairing.jpg", caption: "Pickloo jar beside a dal-bhat thali" },
  { url: "/images/pickloo/size-lineup.jpg", caption: "Pickloo jars in a size lineup" },
  { url: "/images/pickloo/four-jars-dark.jpg", caption: "Pickloo jars on a wooden table" },
  { url: "/images/pickloo/founders-friends.jpg", caption: "The faces behind Pickloo" },
  { url: "/images/pickloo/logo-pickloo.jpg", caption: "Pickloo logo" },
  { url: "/images/pickloo/crown.jpg", caption: "Pickloo crown mark" },
];

export const RETURN_STATUSES = [
  "requested", "approved", "rejected", "received", "completed", "closed",
] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export const REFUND_STATUSES = ["recorded", "processed", "cancelled"] as const;
