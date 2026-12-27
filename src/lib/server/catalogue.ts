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

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function getCatalogue(): Promise<{
  products: Product[];
  categories: CatalogueCategory[];
  fromDb: boolean;
}> {
  if (!dbConfigured)
    return {
      products: PRODUCTS,
      categories: CATEGORIES.map((c) => ({ ...c })),
      fromDb: false,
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
      return {
        id: r.slug,
        slug: r.slug,
        name: r.name,
        weightGrams: r.weight_grams,
        pricePaisa: r.price_paisa,
        originalPricePaisa: r.compare_at_paisa ?? r.price_paisa,
        category: r.category_slug,
        description: r.description || code?.description || "",
        image: r.image || code?.image || "",
        imageAlt: code?.imageAlt ?? `${r.name} ${r.weight_grams}g`,
        gallery: code?.gallery ?? (r.image ? [{ src: r.image, alt: r.name }] : []),
        stock: r.stock,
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
    return {
      products,
      categories: cats.map((c: any) => ({
        slug: c.slug, name: c.name, description: c.description,
      })),
      fromDb: true,
    };
  } catch {
    // DB configured but unreachable: fall back so storefront never blanks.
    return {
      products: PRODUCTS,
      categories: CATEGORIES.map((c) => ({ ...c })),
      fromDb: false,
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
