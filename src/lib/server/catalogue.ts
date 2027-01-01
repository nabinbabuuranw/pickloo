import { query, queryRaw, classifyDbError, dbConfigured, type DbState } from "./db";
import { CATEGORIES, PRODUCTS, type Product } from "@/lib/products";
import type { CouponDef } from "./pricing";
import { normaliseDispatchDate } from "@/lib/preorder";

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
let catalogueStale = false;
let catalogueLastErrorAt: string | null = null;
let catalogueLastSuccessAt: string | null = null;

export function catalogueHealth() {
  return {
    degraded: catalogueDegraded,
    stale: catalogueStale,
    lastErrorAt: catalogueLastErrorAt,
    lastSuccessAt: catalogueLastSuccessAt,
  };
}

/**
 * Last-good catalogue cache: a successful DB catalogue is served
 * fresh for 15s without touching the DB (cold-start flap shield),
 * and on a DB failure the last-good copy is served stale for up to
 * 10 minutes (flagged degraded+stale) before falling back to the
 * code catalogue. Order creation bypasses the cache so pricing and
 * the stock pre-check always read the live rows.
 */
export const CATALOGUE_FRESH_TTL_MS = 15_000;
export const CATALOGUE_STALE_MAX_MS = 10 * 60_000;

export type CatalogueCacheDecision = "fresh" | "stale" | "expired" | "empty";
export function catalogueCacheDecision(
  nowMs: number,
  lastGoodAtMs: number | null,
): CatalogueCacheDecision {
  if (lastGoodAtMs === null) return "empty";
  const age = nowMs - lastGoodAtMs;
  if (age <= CATALOGUE_FRESH_TTL_MS) return "fresh";
  if (age <= CATALOGUE_STALE_MAX_MS) return "stale";
  return "expired";
}

interface LastGoodCatalogue {
  products: Product[];
  categories: CatalogueCategory[];
  atMs: number;
}
let lastGood: LastGoodCatalogue | null = null;

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function getCatalogue(
  opts: { bypassCache?: boolean } = {},
): Promise<{
  products: Product[];
  categories: CatalogueCategory[];
  fromDb: boolean;
  /** True when DB configured but catalogue query failed (fallback served). */
  degraded: boolean;
  /** True when serving the last-good DB catalogue past its fresh TTL. */
  stale: boolean;
  correlationId?: string;
}> {
  if (!dbConfigured)
    return {
      products: PRODUCTS,
      categories: CATEGORIES.map((c) => ({ ...c })),
      fromDb: false,
      degraded: false,
      stale: false,
    };
  if (!opts.bypassCache && lastGood &&
      catalogueCacheDecision(Date.now(), lastGood.atMs) === "fresh")
    return {
      products: lastGood.products,
      categories: lastGood.categories,
      fromDb: true,
      degraded: false,
      stale: false,
    };
  try {
    const rows = await query(
      "SELECT * FROM products WHERE is_active = true AND archived_at IS NULL ORDER BY weight_grams, name",
    );
    const cats = await query(
      "SELECT * FROM categories WHERE is_active = true ORDER BY name",
    );
    const products: Product[] = rows.map((r: any) => {
      const code = PRODUCTS.find((p) => p.slug === r.slug);
      const dbImages: { url: string; alt: string; blurDataUrl?: string }[] =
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
        imageAlt: dbImages[0]?.alt || r.image_alt || code?.imageAlt || `${r.name} ${r.weight_grams} gm`,
        imageBlurDataUrl: dbImages[0]?.blurDataUrl || r.image_blur_data_url || undefined,
        gallery: dbImages.length
          ? dbImages.map((i) => ({ src: i.url, alt: i.alt || r.name, blurDataUrl: i.blurDataUrl }))
          : code?.gallery ?? (r.image ? [{ src: r.image, alt: r.name }] : []),
        stock: r.stock,
        lowStockThreshold: r.low_stock_threshold ?? 10,
        allowPreorder: Boolean(r.allow_preorder),
        preorderDispatchDate: normaliseDispatchDate(r.preorder_dispatch_date),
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
    const categories = cats.map((c: any) => ({
      slug: c.slug, name: c.name, description: c.description,
    }));
    lastGood = { products, categories, atMs: Date.now() };
    catalogueDegraded = false;
    catalogueStale = false;
    catalogueLastSuccessAt = new Date().toISOString();
    return { products, categories, fromDb: true, degraded: false, stale: false };
  } catch (err) {
    // DB configured but unreachable: fall back so storefront never
    // blanks, but log it and flag degradation for /api/health.
    catalogueDegraded = true;
    catalogueLastErrorAt = new Date().toISOString();
    const correlationId = `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    if (lastGood &&
        catalogueCacheDecision(Date.now(), lastGood.atMs) !== "expired") {
      catalogueStale = true;
      console.error(`[catalogue] DB catalogue failed, serving last-good stale catalogue correlationId=${correlationId}`, err);
      return {
        products: lastGood.products,
        categories: lastGood.categories,
        fromDb: true,
        degraded: true,
        stale: true,
        correlationId,
      };
    }
    catalogueStale = false;
    console.error(`[catalogue] DB catalogue failed, serving code fallback correlationId=${correlationId}`, err);
    return {
      products: PRODUCTS,
      categories: CATEGORIES.map((c) => ({ ...c })),
      fromDb: false,
      degraded: true,
      stale: false,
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
 * Archived-product redirect for the product page: returns the
 * same-site target (default /shop) when the slug is archived, else
 * null. Backend helper — the page wiring is a storefront change.
 */
export async function getArchivedProductRedirect(
  slug: string,
): Promise<string | null> {
  if (!dbConfigured) return null;
  try {
    const rows = await query(
      `SELECT redirect_to FROM products
        WHERE slug = $1 AND archived_at IS NOT NULL`,
      [slug],
    );
    return rows[0] ? (rows[0].redirect_to || "/shop") : null;
  } catch {
    return null;
  }
}

/**
 * Health probe on the catalogue table via queryRaw — NO schema
 * bootstrap in the probe (bootstrapping from a health check was the
 * cold-start flap). Bounded; tri-state so a waking database reports
 * `warming`, never unhealthy. A missing products table (fresh DB,
 * bootstrap not yet run) is also `warming`.
 */
export async function pingCatalogue(timeoutMs = 3000): Promise<DbState> {
  if (!dbConfigured) return "down";
  try {
    await Promise.race([
      queryRaw("SELECT slug FROM products LIMIT 1"),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("catalogue ping timeout")), timeoutMs)),
    ]);
    catalogueDegraded = false;
    catalogueStale = false;
    catalogueLastSuccessAt = new Date().toISOString();
    return "ok";
  } catch (err) {
    const state = classifyDbError(err);
    if (state === "down") {
      catalogueDegraded = true;
      catalogueLastErrorAt = new Date().toISOString();
      console.error("[catalogue] health ping failed (down)", err);
    }
    // warming: leave degraded/stale flags as the last catalogue
    // fetch left them — waking up is not a fault.
    return state;
  }
}
