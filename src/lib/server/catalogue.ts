import { query, dbConfigured } from "./db";
import { CATEGORIES, PRODUCTS, type Product } from "@/lib/products";
import type { CouponDef } from "./pricing";

/**
 * Storefront catalogue: database products when configured (admin-editable),
 * code catalogue as internal fallback only when the DB is absent.
 * Gallery imagery stays in code (owner photos); DB image overrides main.
 */
export interface CatalogueCategory {
  slug: string;
  name: string;
  description: string;
}

/**
 * Degraded state: DB configured but the catalogue query failed, so the
 * storefront is serving the code fallback. Surfaced honestly via
 * /api/health instead of silently pretending the DB catalogue is live.
 */
let catalogueDegraded = false;
let catalogueLastErrorAt: string | null = null;
let catalogueLastSuccessAt: string | null = null;

export function catalogueHealth() {
  return {
    degraded: catalogueDegraded,
    lastErrorAt: catalogueLastErrorAt,
    lastSuccessAt: catalogueLastSuccessAt,
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function getCatalogue(): Promise<{
  products: Product[];
  categories: CatalogueCategory[];
  fromDb: boolean;
  /** True when DB configured but catalogue query failed (fallback served). */
  degraded: boolean;
  correlationId?: string;
}> {
  if (!dbConfigured)
    return {
      products: PRODUCTS,
      categories: CATEGORIES.map((c) => ({ ...c })),
      fromDb: false,
      degraded: false,
    };
  try {
    const rows = await query(
      "SELECT * FROM products WHERE is_active = true ORDER BY weight_grams, name",
    );
    const cats = await query(
      "SELECT * FROM categories WHERE is_active = true ORDER BY name",
    );
    const products: Product[] = rows.map((r: any) => {
      const code = PRODUCTS.find((p) => p.slug === r.slug);
      const dbImages: { url: string; alt: string }[] =
        Array.isArray(r.images) ? r.images.filter((i: any) => i?.url) : [];
      return {
        id: r.slug,
        slug: r.slug,
        name: r.name,
        weightGrams: r.weight_grams,
        pricePaisa: r.price_paisa,
        originalPricePaisa: r.compare_at_paisa ?? r.price_paisa,
        category: r.category_slug,
        description: r.description || code?.description || "",
        image: dbImages[0]?.url || r.image || code?.image || "/images/pickloo/crown.jpg",
        imageAlt: dbImages[0]?.alt || code?.imageAlt || `${r.name} ${r.weight_grams}g`,
        gallery: dbImages.length
          ? dbImages.map((i) => ({ src: i.url, alt: i.alt || r.name }))
          : code?.gallery ?? (r.image ? [{ src: r.image, alt: r.name }] : []),
        stock: r.stock,
        lowStockThreshold: r.low_stock_threshold ?? 10,
        sku: r.sku ?? "",
        food: {
          ingredients: r.ingredients ?? "",
          allergens: r.allergens ?? "",
          netWeight: r.net_weight ?? "",
          shelfLife: r.shelf_life ?? "",
          storage: r.storage_instructions ?? "",
          foodLicence: r.food_licence ?? "",
        },
      };
    });
    catalogueDegraded = false;
    catalogueLastSuccessAt = new Date().toISOString();
    return {
      products,
      categories: cats.map((c: any) => ({
        slug: c.slug, name: c.name, description: c.description,
      })),
      fromDb: true,
      degraded: false,
    };
  } catch (err) {
    // DB configured but unreachable: fall back so storefront never
    // blanks, but log it and flag degradation for /api/health.
    catalogueDegraded = true;
    catalogueLastErrorAt = new Date().toISOString();
    const correlationId = `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    console.error(`[catalogue] DB catalogue failed, serving code fallback correlationId=${correlationId}`, err);
    return {
      products: PRODUCTS,
      categories: CATEGORIES.map((c) => ({ ...c })),
      fromDb: false,
      degraded: true,
      correlationId,
    };
  }
}

export async function getDbCoupons(): Promise<CouponDef[]> {
  const rows = await query("SELECT * FROM coupons WHERE is_active = true");
  return rows.map((r: any) => ({
    code: r.code,
    type: r.type === "fixed" ? "fixed" : "percent",
    value: r.value,
    minSubtotalPaisa: r.min_subtotal_paisa,
    startsAt: r.starts_at ? new Date(r.starts_at).toISOString().slice(0, 10) : "",
    expiresAt: r.expires_at ? new Date(r.expires_at).toISOString().slice(0, 10) : "",
    usageLimit: r.usage_limit ?? null,
    perCustomerLimit: r.per_customer_limit ?? null,
  }));
}

/**
 * Health probe on the SAME connection path the shop page uses
 * (query() -> ensureSchema + pool, products table), so /api/health
 * and /shop can never disagree about database health again.
 */
export async function pingCatalogue(timeoutMs = 3000): Promise<boolean> {
  if (!dbConfigured) return false;
  try {
    await Promise.race([
      query("SELECT slug FROM products LIMIT 1"),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("catalogue ping timeout")), timeoutMs)),
    ]);
    catalogueDegraded = false;
    catalogueLastSuccessAt = new Date().toISOString();
    return true;
  } catch (err) {
    catalogueDegraded = true;
    catalogueLastErrorAt = new Date().toISOString();
    console.error("[catalogue] health ping failed", err);
    return false;
  }
}
