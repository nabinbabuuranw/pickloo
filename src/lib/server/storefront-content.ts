import { dbConfigured, query } from "./db";
import { GALLERY_SEED } from "@/lib/site-content";
import {
  resolveGalleryImages, type StorefrontGalleryImage,
} from "@/lib/gallery";

/**
 * Storefront reads of owner-published admin content. Every helper is
 * guarded (no DB / DB error / unpublished / empty) and returns null or
 * [] so pages keep their existing verified static copy as fallback.
 * Server-only.
 */
export interface PublishedContent { title: string; body: string }
export interface PinnedOffer {
  id: number; title: string; body: string; productSlug: string;
}
export interface ActiveCollection {
  slug: string; name: string; description: string; productSlugs: string[];
}
export interface StoreSettings {
  storeName: string; email: string; phone: string; address: string;
  codEnabled: boolean; onlinePaymentsNote: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function getPublishedContent(
  key: string,
): Promise<PublishedContent | null> {
  if (!dbConfigured) return null;
  try {
    const rows = await query(
      `SELECT title, body FROM site_content
        WHERE key = $1 AND is_published = true AND btrim(body) <> ''`,
      [key],
    );
    return rows[0] ? { title: rows[0].title, body: rows[0].body } : null;
  } catch {
    return null;
  }
}

/** Page-specific published text first, generic "policies" block second. */
export async function getPolicyContent(
  key: string,
): Promise<PublishedContent | null> {
  return (await getPublishedContent(key)) ?? getPublishedContent("policies");
}

export async function getPinnedOffers(): Promise<PinnedOffer[]> {
  if (!dbConfigured) return [];
  try {
    const rows = await query(
      `SELECT id, title, body, product_slug FROM offers
        WHERE is_active = true AND is_pinned = true
        ORDER BY sort_order, id LIMIT 6`,
    );
    return rows.map((r: any) => ({
      id: r.id, title: r.title, body: r.body, productSlug: r.product_slug,
    }));
  } catch {
    return [];
  }
}

export async function getActiveCollections(): Promise<ActiveCollection[]> {
  if (!dbConfigured) return [];
  try {
    const rows = await query(
      `SELECT c.slug, c.name, c.description,
              array_agg(cp.product_slug ORDER BY cp.sort_order) AS product_slugs
         FROM collections c
         JOIN collection_products cp ON cp.collection_slug = c.slug
         JOIN products p ON p.slug = cp.product_slug AND p.is_active = true
        WHERE c.is_active = true
        GROUP BY c.slug ORDER BY c.sort_order, c.name LIMIT 6`,
    );
    return rows.map((r: any) => ({
      slug: r.slug, name: r.name, description: r.description,
      productSlugs: r.product_slugs ?? [],
    }));
  } catch {
    return [];
  }
}

export async function getStoreSettings(): Promise<StoreSettings | null> {
  if (!dbConfigured) return null;
  try {
    const rows = await query("SELECT * FROM store_settings WHERE id = 1");
    const r: any = rows[0];
    if (!r) return null;
    return {
      storeName: r.store_name, email: r.email, phone: r.phone,
      address: r.address, codEnabled: r.cod_enabled,
      onlinePaymentsNote: r.online_payments_note,
    };
  } catch {
    return null;
  }
}

/** Split CMS body into paragraphs (blank-line separated). */
export function contentParagraphs(body: string): string[] {
  return body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

/**
 * Homepage gallery strip: active DB images in sort_order. DB absent
 * or unreachable falls back to the code seed (existing owner photos);
 * a DB with no active images returns [] so the strip hides rather
 * than resurrecting photos the owner deactivated/deleted.
 */
export async function getGalleryImages(): Promise<StorefrontGalleryImage[]> {
  if (!dbConfigured) return resolveGalleryImages(null, GALLERY_SEED);
  try {
    const rows = await query(
      `SELECT url, caption, alt, blur_data_url, is_active, sort_order
         FROM gallery_images
        WHERE is_active = true
        ORDER BY sort_order, id LIMIT 24`,
    );
    return resolveGalleryImages(rows, GALLERY_SEED);
  } catch {
    return resolveGalleryImages(null, GALLERY_SEED);
  }
}
