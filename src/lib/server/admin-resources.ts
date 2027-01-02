import { z } from "zod";
import { query, withTransaction } from "./db";
import { notify } from "./notifications";
import { REFUND_STATUSES, RETURN_STATUSES } from "@/lib/site-content";
import { auditLog } from "./audit";
import { publishGateError } from "@/lib/publish-gate";
import { parsePeriod, periodRange } from "@/lib/periods";
import {
  applyStockChange, notifyLowStockAlerts, setStockLevel, type LowStockAlert,
} from "./stock";
import type { StaffRole } from "@/lib/roles";
import {
  archiveActionError, normalizeRedirectTo, priceChangeError,
} from "@/lib/product-archive";
import {
  isValidBlurDataUrl, normalizeProductImages, orphanedImageUrls,
  MAX_ALT_LENGTH, MAX_BLUR_DATA_URL_LENGTH,
} from "@/lib/image-upload";
import { clientExecutor, recordContentHistory } from "./content-history";

/** Admin mutation refused for a client-visible reason (403/400/...). */
export class AdminResourceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Admin CRUD resources (all behind Clerk + ADMIN_EMAILS allowlist in the
 * route handlers). Every mutation is audit-logged.
 */
export const productSchema = z.object({
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(120),
  weightGrams: z.number().int().min(1).max(100000),
  pricePaisa: z.number().int().min(0),
  compareAtPaisa: z.number().int().min(0).nullable().optional(),
  stock: z.number().int().min(0).nullable().optional(),
  // Prompt 6: per-product low-stock threshold + reason for a stock set
  // (the change itself is ledger-first via server/stock, never silent).
  lowStockThreshold: z.number().int().min(0).max(100000).optional(),
  // Pre-orders: owner-enabled per product + expected dispatch date.
  allowPreorder: z.boolean().optional(),
  preorderDispatchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  stockReason: z.string().trim().max(300).optional(),
  isActive: z.boolean().optional(),
  // Archive redirect target (same-site path only, default /shop).
  redirectTo: z.string().trim().max(500)
    .refine((v) => normalizeRedirectTo(v) !== null,
      "Redirect must be a same-site path like /shop")
    .optional(),
  image: z.string().max(500).optional(),
  imageAlt: z.string().trim().max(MAX_ALT_LENGTH).optional(),
  imageBlurDataUrl: z.string().max(MAX_BLUR_DATA_URL_LENGTH)
    .refine((v) => v === "" || isValidBlurDataUrl(v),
      "Blur placeholder must be a small inline image data URL")
    .optional(),
  // Ordered product images; first is primary (cards/gallery/OG).
  images: z.array(z.object({
    url: z.string().trim().min(1).max(1000)
      .refine((v) => v.startsWith("/") || /^https:\/\//.test(v),
        "Image must be a site path or https URL"),
    alt: z.string().trim().max(MAX_ALT_LENGTH).default(""),
    cardUrl: z.string().trim().max(1000)
      .refine((v) => v.startsWith("/") || /^https:\/\//.test(v),
        "Card image must be a site path or https URL")
      .optional(),
    blurDataUrl: z.string().max(MAX_BLUR_DATA_URL_LENGTH)
      .refine((v) => isValidBlurDataUrl(v),
        "Blur placeholder must be a small inline image data URL")
      .optional(),
  })).max(12).optional(),
  categorySlug: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  sku: z.string().trim().max(60).optional(),
  // Food info (owner-confirmed only; empty = hidden on storefront)
  ingredients: z.string().trim().max(2000).optional(),
  allergens: z.string().trim().max(1000).optional(),
  netWeight: z.string().trim().max(100).optional(),
  shelfLife: z.string().trim().max(200).optional(),
  storage: z.string().trim().max(500).optional(),
  foodLicence: z.string().trim().max(200).optional(),
});
export const categorySchema = z.object({
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(120),
  description: z.string().max(1000).optional(),
  isActive: z.boolean().optional(),
});
export const couponSchema = z.object({
  code: z.string().trim().min(2).max(40).transform((v) => v.toUpperCase()),
  type: z.enum(["percent", "fixed"]),
  value: z.number().int().min(1),
  minSubtotalPaisa: z.number().int().min(0).optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  perCustomerLimit: z.number().int().min(1).nullable().optional(),
  isActive: z.boolean().optional(),
  startsAt: z.string().max(20).nullable().optional(),
  expiresAt: z.string().max(20).nullable().optional(),
});
export const deliverySchema = z.object({
  areas: z.string().max(2000).optional(),
  feePaisa: z.number().int().min(0).nullable().optional(),
  note: z.string().max(500).optional(),
});
export const reviewModerationSchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]),
});
export const ticketStatusSchema = z.object({
  status: z.enum(["open", "assigned", "in_progress", "waiting_customer", "resolved", "closed"]),
});


/* --- Admin modules (2026-12-27): offers/gallery/brands/collections/
   content/returns/payments/refunds/notifications/settings --- */
const slugField = z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/);
export const offerSchema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().max(2000).optional(),
  productSlug: z.string().trim().max(100).optional(),
  isPinned: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(-1000).max(1000).optional(),
});
export const gallerySchema = z.object({
  url: z.string().trim().min(1).max(500)
    .refine((v) => v.startsWith("/") || /^https?:\/\//.test(v),
      "Image must be a site path or http(s) URL"),
  caption: z.string().trim().max(300).optional(),
  alt: z.string().trim().max(MAX_ALT_LENGTH).optional(),
  blurDataUrl: z.string().max(MAX_BLUR_DATA_URL_LENGTH)
    .refine((v) => v === "" || isValidBlurDataUrl(v),
      "Blur placeholder must be a small inline image data URL")
    .optional(),
  sortOrder: z.number().int().min(-1000).max(1000).optional(),
  isActive: z.boolean().optional(),
});
export const brandSchema = z.object({
  slug: slugField,
  name: z.string().trim().min(1).max(120),
  tagline: z.string().trim().max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  logoUrl: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
});
export const collectionSchema = z.object({
  slug: slugField,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(-1000).max(1000).optional(),
  productSlugs: z.array(slugField).max(100).optional(),
});
export const contentSchema = z.object({
  key: slugField,
  title: z.string().trim().max(160).optional(),
  body: z.string().max(20000).optional(),
  isPublished: z.boolean().optional(),
});
export const returnCreateSchema = z.object({
  orderId: z.string().trim().min(3).max(64),
  reason: z.string().trim().min(2).max(1000),
  note: z.string().trim().max(1000).optional(),
});
export const returnUpdateSchema = z.object({
  status: z.enum(RETURN_STATUSES).optional(),
  note: z.string().trim().max(1000).optional(),
});
export const refundCreateSchema = z.object({
  orderId: z.string().trim().min(3).max(64),
  amountPaisa: z.number().int().min(1),
  reason: z.string().trim().min(2).max(500),
  // Gateway refunds record the provider reference; when a gateway has
  // no refund API the refund is recorded explicitly as manual.
  gateway: z.enum(["cod", "esewa", "khalti", "fonepay"]).optional(),
  providerReference: z.string().trim().max(200).optional(),
  isManual: z.boolean().optional(),
  restockItems: z.boolean().optional().default(false),
}).refine((d) => d.isManual !== false || Boolean(d.providerReference?.trim()),
  { message: "Provider reference is required for a gateway refund (or mark it manual)" });
export const refundUpdateSchema = z.object({
  status: z.enum(REFUND_STATUSES),
});
export const settingsSchema = z.object({
  storeName: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(300).optional(),
  codEnabled: z.boolean().optional(),
  onlinePaymentsNote: z.string().trim().max(500).optional(),
});
export const notificationReadSchema = z.object({
  isRead: z.literal(true),
});

async function assertProductsExist(productSlugs: string[]): Promise<string[]> {
  const unique = [...new Set(productSlugs)];
  if (unique.length) {
    const found = await query(
      "SELECT slug FROM products WHERE slug = ANY($1::text[])", [unique]);
    if (found.length !== unique.length)
      throw new Error("One or more product slugs do not exist.");
  }
  return unique;
}

/** Replace a collection's product assignment (validated, ordered). */
async function setCollectionProducts(
  collectionSlug: string, productSlugs: string[],
): Promise<void> {
  const unique = await assertProductsExist(productSlugs);
  await withTransaction(async (client) => {
    await client.query(
      "DELETE FROM collection_products WHERE collection_slug = $1",
      [collectionSlug]);
    for (const [i, slug] of unique.entries())
      await client.query(
        `INSERT INTO collection_products (collection_slug, product_slug, sort_order)
         VALUES ($1,$2,$3)`, [collectionSlug, slug, i]);
  });
}

type ActorRole = StaffRole | null | undefined;
const roleOf = (role: ActorRole) => role ?? "";

export async function adminList(
  resource: string, actorEmail = "", params?: URLSearchParams,
): Promise<unknown> {
  switch (resource) {
    case "products":
      return query("SELECT * FROM products ORDER BY weight_grams, name");
    case "categories":
      return query("SELECT * FROM categories ORDER BY name");
    case "coupons":
      return query("SELECT * FROM coupons ORDER BY created_at DESC");
    case "delivery": {
      const rows = await query("SELECT * FROM delivery_settings WHERE id = 1");
      return rows[0] ?? null;
    }
    case "reviews":
      return query("SELECT * FROM reviews ORDER BY created_at DESC LIMIT 200");
    case "contact":
      return query("SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200");
    case "newsletter":
      return query("SELECT * FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 500");
    case "tickets":
      return query("SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 200");
    case "audit": {
      // Filters: actor, action, entity, search, period/from/to.
      const clauses: string[] = [];
      const values: unknown[] = [];
      const bind = (v: unknown) => { values.push(v); return `$${values.length}`; };
      const actor = params?.get("actor")?.trim();
      const action = params?.get("action")?.trim();
      const entity = params?.get("entity")?.trim();
      const search = params?.get("search")?.trim();
      if (actor) clauses.push(`actor ILIKE ${bind(`%${actor}%`)}`);
      if (action) clauses.push(`action ILIKE ${bind(`%${action}%`)}`);
      if (entity) clauses.push(`entity = ${bind(entity)}`);
      if (search) {
        const like = bind(`%${search}%`);
        clauses.push(`(detail ILIKE ${like} OR entity_id ILIKE ${like} OR action ILIKE ${like})`);
      }
      const range = periodRange(parsePeriod(params?.get("period"), "all"));
      const from = params?.get("from") || range.from?.toISOString();
      const to = params?.get("to") || range.to?.toISOString();
      if (from) clauses.push(`created_at >= ${bind(from)}`);
      if (to) clauses.push(`created_at < ${bind(to)}`);
      return query(
        `SELECT * FROM audit_logs ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
          ORDER BY created_at DESC LIMIT 500`, values);
    }
    case "customers":
      return query(
        `SELECT MAX(clerk_user_id) AS clerk_user_id, MAX(customer_name) AS name,
                MAX(phone) AS phone, MAX(email) AS email, COUNT(*)::int AS orders,
                COALESCE(SUM(total_paisa),0)::bigint AS total_paisa,
                MAX(created_at) AS last_order_at,
                BOOL_OR(clerk_user_id IS NOT NULL) AS registered
           FROM orders
          GROUP BY COALESCE(clerk_user_id, 'phone:' || phone)
          ORDER BY last_order_at DESC LIMIT 200`,
      );
    case "stats": {
      const [totals] = await query(
        `SELECT COUNT(*)::int AS orders,
                COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
                COUNT(*) FILTER (WHERE status = 'delivered')::int AS delivered,
                COALESCE(SUM(total_paisa) FILTER (WHERE payment_status = 'collected'),0)::bigint AS revenue_paisa,
                COALESCE(SUM(total_paisa) FILTER (WHERE status <> 'cancelled'),0)::bigint AS gross_paisa
           FROM orders`,
      );
      const [counts] = await query(
        `SELECT (SELECT COUNT(*)::int FROM products WHERE is_active AND archived_at IS NULL) AS products,
                (SELECT COUNT(*)::int FROM support_tickets WHERE status NOT IN ('resolved','closed')) AS open_tickets,
                (SELECT COUNT(*)::int FROM newsletter_subscribers) AS subscribers,
                (SELECT COUNT(*)::int FROM reviews WHERE status = 'pending') AS pending_reviews`,
      );
      return { ...totals, ...counts };
    }
    case "offers":
      return query("SELECT * FROM offers ORDER BY is_pinned DESC, sort_order, id");
    case "gallery":
      return query("SELECT * FROM gallery_images ORDER BY sort_order, id");
    case "brands":
      return query("SELECT * FROM brands ORDER BY name");
    case "collections":
      return query(
        `SELECT c.*,
                COALESCE(array_agg(cp.product_slug ORDER BY cp.sort_order)
                  FILTER (WHERE cp.product_slug IS NOT NULL), '{}') AS product_slugs
           FROM collections c
           LEFT JOIN collection_products cp ON cp.collection_slug = c.slug
          GROUP BY c.slug ORDER BY c.sort_order, c.name`);
    case "content":
      return query("SELECT * FROM site_content ORDER BY key");
    case "returns":
      return query(
        `SELECT r.*, o.customer_name, o.phone, o.total_paisa, o.status AS order_status
           FROM return_requests r JOIN orders o ON o.id = r.order_id
          ORDER BY r.created_at DESC LIMIT 200`);
    case "payments": {
      // Period (Nepal days, default today via UI): payments recorded in
      // the period + orders placed in the period.
      const range = periodRange(parsePeriod(params?.get("period"), "all"));
      const from = range.from?.toISOString() ?? null;
      const to = range.to?.toISOString() ?? null;
      const payments = await query(
        `SELECT p.*, o.customer_name FROM payments p
           JOIN orders o ON o.id = p.order_id
          WHERE ($1::timestamptz IS NULL OR p.created_at >= $1)
            AND ($2::timestamptz IS NULL OR p.created_at < $2)
          ORDER BY p.created_at DESC LIMIT 200`, [from, to]);
      const orders = await query(
        `SELECT id, customer_name, phone, total_paisa, payment_method,
                payment_status, status, created_at
           FROM orders
          WHERE ($1::timestamptz IS NULL OR created_at >= $1)
            AND ($2::timestamptz IS NULL OR created_at < $2)
          ORDER BY created_at DESC LIMIT 200`, [from, to]);
      return { payments, orders, period: parsePeriod(params?.get("period"), "all") };
    }
    case "refunds":
      return query(
        `SELECT r.*, o.customer_name, o.total_paisa AS order_total_paisa
           FROM refunds r JOIN orders o ON o.id = r.order_id
          ORDER BY r.created_at DESC LIMIT 200`);
    case "notifications":
      // Admin notifications are addressed to admin emails (new orders,
      // tickets); an admin sees only their own inbox.
      return query(
        `SELECT id, title, body, is_read, created_at FROM notifications
          WHERE email <> '' AND lower(email) = lower($1)
          ORDER BY created_at DESC LIMIT 100`, [actorEmail]);
    case "settings": {
      const rows = await query("SELECT * FROM store_settings WHERE id = 1");
      return rows[0] ?? null;
    }
    case "content-history": {
      const clauses: string[] = [];
      const values: unknown[] = [];
      const bind = (v: unknown) => { values.push(v); return `$${values.length}`; };
      const entity = params?.get("entity")?.trim();
      const entityId = params?.get("entityId")?.trim();
      if (entity) clauses.push(`entity = ${bind(entity)}`);
      if (entityId) clauses.push(`entity_id = ${bind(entityId)}`);
      const limit = Math.min(200, Math.max(1,
        Number(params?.get("limit")) || 50));
      return query(
        `SELECT * FROM content_history
          ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
          ORDER BY created_at DESC, id DESC LIMIT ${bind(limit)}`, values);
    }
    default:
      return null;
  }
}

export async function adminCreate(
  resource: string, body: unknown, actor: string,
  actorRole: ActorRole = null,
): Promise<unknown> {
  if (resource === "products") {
    const d = productSchema.parse(body);
    // Creating a product sets its price: super_admin only.
    const priceError = priceChangeError(actorRole,
      { pricePaisa: d.pricePaisa, compareAtPaisa: d.compareAtPaisa }, null);
    if (priceError) throw new AdminResourceError(priceError, 403);
    // Draft by default: a new product is inactive unless the admin
    // explicitly publishes it (isActive: true), which must pass the
    // food-facts publish gate. Gate refusals are client-visible 400s,
    // never a generic 500.
    const isActive = d.isActive ?? false;
    if (isActive) {
      const gate = publishGateError(d);
      if (gate) throw new AdminResourceError(gate, 400);
    }
    const images = normalizeProductImages(d.images ?? [], d.name, d.weightGrams);
    const alerts: LowStockAlert[] = [];
    // Insert with stock NULL, then an 'opening' movement when a count
    // was given — no products.stock write without a movement.
    const row = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO products (slug, name, weight_grams, price_paisa, compare_at_paisa,
           stock, low_stock_threshold, is_active, image, category_slug, description, sku,
           ingredients, allergens, net_weight, shelf_life, storage_instructions, food_licence, images,
           allow_preorder, preorder_dispatch_date, redirect_to, image_alt, image_blur_data_url)
         VALUES ($1,$2,$3,$4,$5,NULL,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::jsonb,$19,$20,$21,$22,$23) RETURNING *`,
        [d.slug, d.name, d.weightGrams, d.pricePaisa, d.compareAtPaisa ?? null,
         d.lowStockThreshold ?? 10, isActive, images[0]?.url ?? d.image ?? "",
         d.categorySlug ?? "chicken-pickle", d.description ?? "", d.sku ?? "",
         d.ingredients ?? "", d.allergens ?? "", d.netWeight ?? "",
         d.shelfLife ?? "", d.storage ?? "", d.foodLicence ?? "",
         JSON.stringify(images),
         d.allowPreorder ?? false, d.preorderDispatchDate ?? null,
         normalizeRedirectTo(d.redirectTo),
         images[0]?.alt ?? d.imageAlt ?? "",
         images[0]?.blurDataUrl ?? d.imageBlurDataUrl ?? ""],
      );
      let created = inserted.rows[0];
      if (d.stock !== undefined && d.stock !== null) {
        const change = await setStockLevel(client, {
          slug: d.slug, stock: d.stock, kind: "opening",
          reason: d.stockReason || "Opening stock (product created)",
          actor,
        });
        if (change?.alert) alerts.push(change.alert);
        const fresh = await client.query(
          "SELECT * FROM products WHERE slug = $1", [d.slug]);
        created = fresh.rows[0];
      }
      await recordContentHistory(clientExecutor(client), {
        entity: "product", entityId: d.slug, action: "product.create",
        actor, actorRole: roleOf(actorRole), before: null, after: created,
      });
      return created;
    });
    await notifyLowStockAlerts(alerts).catch(() => undefined);
    await auditLog(actor, "product.create", d.slug, { entity: "product", entityId: d.slug, actorRole: roleOf(actorRole), before: null, after: row as Record<string, unknown> });
    return row;
  }
  if (resource === "categories") {
    const d = categorySchema.parse(body);
    const rows = await query(
      `INSERT INTO categories (slug, name, description, is_active)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [d.slug, d.name, d.description ?? "", d.isActive ?? true],
    );
    await auditLog(actor, "category.create", d.slug);
    return rows[0];
  }
  if (resource === "coupons") {
    const d = couponSchema.parse(body);
    const rows = await query(
      `INSERT INTO coupons (code, type, value, min_subtotal_paisa, usage_limit,
         per_customer_limit, is_active, starts_at, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [d.code, d.type, d.value, d.minSubtotalPaisa ?? 0, d.usageLimit ?? null,
       d.perCustomerLimit ?? null, d.isActive ?? true,
       d.startsAt || null, d.expiresAt || null],
    );
    await auditLog(actor, "coupon.create", d.code, { entity: "coupon", entityId: d.code, actorRole: roleOf(actorRole), before: null, after: rows[0] });
    return rows[0];
  }
  if (resource === "offers") {
    const d = offerSchema.parse(body);
    if (d.productSlug) await assertProductsExist([d.productSlug]);
    const rows = await query(
      `INSERT INTO offers (title, body, product_slug, is_pinned, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [d.title, d.body ?? "", d.productSlug ?? "", d.isPinned ?? false,
       d.isActive ?? true, d.sortOrder ?? 0]);
    await auditLog(actor, "offer.create", d.title);
    return rows[0];
  }
  if (resource === "gallery") {
    // Upsert by URL (UNIQUE): re-adding a URL updates its entry.
    // The dedicated /api/admin/gallery routes are the primary path.
    const { upsertGalleryImage } = await import("./gallery");
    const { row } = await upsertGalleryImage(body, actor, roleOf(actorRole));
    return row;
  }
  if (resource === "brands") {
    const d = brandSchema.parse(body);
    const rows = await query(
      `INSERT INTO brands (slug, name, tagline, description, logo_url, is_active)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [d.slug, d.name, d.tagline ?? "", d.description ?? "",
       d.logoUrl ?? "", d.isActive ?? true]);
    await auditLog(actor, "brand.create", d.slug);
    return rows[0];
  }
  if (resource === "collections") {
    const d = collectionSchema.parse(body);
    if (d.productSlugs) await assertProductsExist(d.productSlugs);
    const rows = await query(
      `INSERT INTO collections (slug, name, description, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [d.slug, d.name, d.description ?? "", d.isActive ?? true, d.sortOrder ?? 0]);
    if (d.productSlugs) await setCollectionProducts(d.slug, d.productSlugs);
    await auditLog(actor, "collection.create", d.slug);
    return { ...rows[0], product_slugs: d.productSlugs ?? [] };
  }
  if (resource === "content") {
    // Upsert by key so the editor can add blocks (e.g. privacy) too.
    const d = contentSchema.parse(body);
    const row = await withTransaction(async (client) => {
      const before = await client.query(
        "SELECT * FROM site_content WHERE key = $1", [d.key]);
      const rows = await client.query(
        `INSERT INTO site_content (key, title, body, is_published)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (key) DO UPDATE SET
           title = COALESCE(NULLIF(EXCLUDED.title,''), site_content.title),
           body = EXCLUDED.body, is_published = EXCLUDED.is_published,
           updated_at = now()
         RETURNING *`,
        [d.key, d.title ?? "", d.body ?? "", d.isPublished ?? false]);
      await recordContentHistory(clientExecutor(client), {
        entity: "content", entityId: d.key, action: "content.upsert",
        actor, actorRole: roleOf(actorRole),
        before: before.rows[0] ?? null, after: rows.rows[0],
      });
      return rows.rows[0];
    });
    await auditLog(actor, "content.upsert",
      `${d.key} published=${d.isPublished ?? false}`);
    return row;
  }
  if (resource === "returns") {
    const d = returnCreateSchema.parse(body);
    const order = await query("SELECT id FROM orders WHERE id = $1", [d.orderId]);
    if (!order[0]) throw new Error("Order not found — check the order ID.");
    const rows = await query(
      `INSERT INTO return_requests (order_id, reason, note)
       VALUES ($1,$2,$3) RETURNING *`,
      [d.orderId, d.reason, d.note ?? ""]);
    await auditLog(actor, "return.create", `${d.orderId} #${rows[0].id}`);
    return rows[0];
  }
  if (resource === "refunds") {
    // Finance-sensitive: admin-only route, capped at the order total
    // across all refunds (same rule as /api/finance/refunds).
    const d = refundCreateSchema.parse(body);
    const result = await withTransaction(async (client) => {
      const { rows } = await client.query(
        "SELECT total_paisa, clerk_user_id, email FROM orders WHERE id = $1 FOR UPDATE",
        [d.orderId]);
      if (!rows[0]) throw new Error("Order not found — check the order ID.");
      const prior = await client.query(
        "SELECT COALESCE(SUM(amount_paisa),0)::bigint AS total FROM refunds WHERE order_id = $1 AND status <> 'cancelled'",
        [d.orderId]);
      if (Number(prior.rows[0].total) + d.amountPaisa > rows[0].total_paisa)
        throw new Error("Refund exceeds the order total.");
      // Restock is opt-in (default off) and exactly-once per order:
      // a second refund with the box ticked never restocks twice.
      let restockedAt: string | null = null;
      if (d.restockItems) {
        const priorRestock = await client.query(
          "SELECT id FROM refunds WHERE order_id = $1 AND restocked_at IS NOT NULL LIMIT 1",
          [d.orderId]);
        if (!priorRestock.rows[0]) {
          const items = await client.query(
            "SELECT product_slug, quantity FROM order_items WHERE order_id = $1",
            [d.orderId]);
          for (const item of items.rows) {
            try {
              await applyStockChange(client, {
                slug: item.product_slug, delta: item.quantity, kind: "return",
                reason: `Refund restock — order ${d.orderId}`,
                orderId: d.orderId, actor,
              });
            } catch { /* unknown-stock product: nothing to restock */ }
          }
          restockedAt = new Date().toISOString();
        }
      }
      const inserted = await client.query(
        `INSERT INTO refunds (order_id, amount_paisa, reason, actor, gateway, provider_reference, is_manual, restock_items, restocked_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [d.orderId, d.amountPaisa, d.reason, actor, d.gateway ?? "cod",
         d.providerReference ?? "", d.isManual ?? !d.providerReference,
         d.restockItems, restockedAt]);
      return { refund: inserted.rows[0], cust: rows[0] };
    });
    await auditLog(actor, "refund.record", `${d.orderId} ${d.amountPaisa}`);
    await notify({ clerkUserId: result.cust.clerk_user_id,
      email: result.cust.email,
      title: `Refund recorded for ${d.orderId}`, body: d.reason });
    return result.refund;
  }
  throw new Error(`Create not supported for ${resource}`);
}

export async function adminUpdate(
  resource: string, id: string, body: unknown, actor: string,
  actorRole: ActorRole = null,
): Promise<unknown> {
  if (resource === "products") {
    const d = productSchema.partial().parse(body);
    const [beforeProduct] = await query(
      "SELECT * FROM products WHERE slug = $1", [id]);
    // Price/compare-at changes are super_admin only; re-saving the
    // same price from the full admin form is not a change.
    if (beforeProduct) {
      const priceError = priceChangeError(actorRole,
        { pricePaisa: d.pricePaisa, compareAtPaisa: d.compareAtPaisa },
        beforeProduct);
      if (priceError) throw new AdminResourceError(priceError, 403);
    }
    // Publishing a draft, or restoring an archived product straight to
    // live, must pass the same gate as create-active (400, not 500).
    if (beforeProduct && d.isActive === true
      && (!beforeProduct.is_active || beforeProduct.archived_at)) {
      const gate = publishGateError({
        stock: d.stock !== undefined ? d.stock : beforeProduct.stock,
        ingredients: d.ingredients ?? beforeProduct.ingredients,
        allergens: d.allergens ?? beforeProduct.allergens,
        netWeight: d.netWeight ?? beforeProduct.net_weight,
        shelfLife: d.shelfLife ?? beforeProduct.shelf_life,
        storage: d.storage ?? beforeProduct.storage_instructions,
        foodLicence: d.foodLicence ?? beforeProduct.food_licence,
      });
      if (gate) throw new AdminResourceError(gate, 400);
    }
    const images = d.images
      ? normalizeProductImages(d.images,
          d.name ?? beforeProduct?.name,
          d.weightGrams ?? beforeProduct?.weight_grams)
      : undefined;
    const alerts: LowStockAlert[] = [];
    // Stock is NOT written by this UPDATE: a changed stock value goes
    // through setStockLevel so it always leaves a ledger movement
    // (kind 'correction'). Threshold edits are not stock movements.
    const row = await withTransaction(async (client) => {
      const rows = await client.query(
        `UPDATE products SET
           name = COALESCE($2, name), weight_grams = COALESCE($3, weight_grams),
           price_paisa = COALESCE($4, price_paisa),
           compare_at_paisa = CASE WHEN $5::boolean THEN $6 ELSE compare_at_paisa END,
           low_stock_threshold = COALESCE($7, low_stock_threshold),
           is_active = COALESCE($8, is_active), image = COALESCE($9, image),
           category_slug = COALESCE($10, category_slug),
           description = COALESCE($11, description), sku = COALESCE($12, sku),
           ingredients = COALESCE($13, ingredients), allergens = COALESCE($14, allergens),
           net_weight = COALESCE($15, net_weight), shelf_life = COALESCE($16, shelf_life),
           storage_instructions = COALESCE($17, storage_instructions),
           food_licence = COALESCE($18, food_licence),
           images = COALESCE($19::jsonb, images),
           allow_preorder = COALESCE($20, allow_preorder),
           preorder_dispatch_date = CASE WHEN $21::boolean THEN $22 ELSE preorder_dispatch_date END,
           redirect_to = COALESCE($23, redirect_to),
           image_alt = COALESCE($24, image_alt),
           image_blur_data_url = COALESCE($25, image_blur_data_url),
           archived_at = CASE WHEN $8::boolean THEN NULL ELSE archived_at END,
           archived_by = CASE WHEN $8::boolean THEN NULL ELSE archived_by END,
           updated_at = now()
         WHERE slug = $1 RETURNING *`,
        [id, d.name ?? null, d.weightGrams ?? null, d.pricePaisa ?? null,
         d.compareAtPaisa !== undefined, d.compareAtPaisa ?? null,
         d.lowStockThreshold ?? null,
         d.isActive ?? null, images ? (images[0]?.url ?? "") : (d.image ?? null), d.categorySlug ?? null,
         d.description ?? null, d.sku ?? null,
         d.ingredients ?? null, d.allergens ?? null, d.netWeight ?? null,
         d.shelfLife ?? null, d.storage ?? null, d.foodLicence ?? null,
         images ? JSON.stringify(images) : null,
         d.allowPreorder ?? null,
         d.preorderDispatchDate !== undefined, d.preorderDispatchDate ?? null,
         d.redirectTo !== undefined ? normalizeRedirectTo(d.redirectTo) : null,
         images ? (images[0]?.alt ?? "") : (d.imageAlt ?? null),
         images ? (images[0]?.blurDataUrl ?? "") : (d.imageBlurDataUrl ?? null)],
      );
      if (!rows.rows[0]) return null;
      let updated = rows.rows[0];
      if (d.stock !== undefined) {
        const change = await setStockLevel(client, {
          slug: id, stock: d.stock, kind: "correction",
          reason: d.stockReason || "Stock set in Admin → Products",
          actor,
        });
        if (change?.alert) alerts.push(change.alert);
        if (change) {
          const fresh = await client.query(
            "SELECT * FROM products WHERE slug = $1", [id]);
          updated = fresh.rows[0];
        }
      }
      await recordContentHistory(clientExecutor(client), {
        entity: "product", entityId: id, action: "product.update",
        actor, actorRole: roleOf(actorRole),
        before: beforeProduct ?? null, after: updated,
      });
      return updated;
    });
    await notifyLowStockAlerts(alerts).catch(() => undefined);
    if (row && images && beforeProduct) {
      // Removed/replaced images: delete stored files incl. the 800px
      // card sibling, so storage does not accumulate orphans. Site
      // defaults are excluded inside orphanedImageUrls.
      const { deleteStoredImages } = await import("./image-storage");
      const before = Array.isArray(beforeProduct.images) ? beforeProduct.images : [];
      void deleteStoredImages(orphanedImageUrls(before, images));
    }
    if (row) await auditLog(actor, "product.update", id, {
      entity: "product", entityId: id, actorRole: roleOf(actorRole),
      before: beforeProduct ?? null, after: row as Record<string, unknown>,
    });
    return row;
  }
  if (resource === "categories") {
    const d = categorySchema.partial().parse(body);
    const rows = await query(
      `UPDATE categories SET name = COALESCE($2, name),
         description = COALESCE($3, description), is_active = COALESCE($4, is_active)
       WHERE slug = $1 RETURNING *`,
      [id, d.name ?? null, d.description ?? null, d.isActive ?? null],
    );
    await auditLog(actor, "category.update", id);
    return rows[0] ?? null;
  }
  if (resource === "coupons") {
    const d = couponSchema.partial().parse(body);
    const [beforeCoupon] = await query(
      "SELECT * FROM coupons WHERE code = $1", [id.toUpperCase()]);
    const rows = await query(
      `UPDATE coupons SET type = COALESCE($2, type), value = COALESCE($3, value),
         min_subtotal_paisa = COALESCE($4, min_subtotal_paisa),
         usage_limit = CASE WHEN $5::boolean THEN $6 ELSE usage_limit END,
         per_customer_limit = CASE WHEN $7::boolean THEN $8 ELSE per_customer_limit END,
         is_active = COALESCE($9, is_active),
         starts_at = CASE WHEN $10::boolean THEN $11 ELSE starts_at END,
         expires_at = CASE WHEN $12::boolean THEN $13 ELSE expires_at END
       WHERE code = $1 RETURNING *`,
      [id.toUpperCase(), d.type ?? null, d.value ?? null,
       d.minSubtotalPaisa ?? null, d.usageLimit !== undefined, d.usageLimit ?? null,
       d.perCustomerLimit !== undefined, d.perCustomerLimit ?? null,
       d.isActive ?? null, d.startsAt !== undefined, d.startsAt || null,
       d.expiresAt !== undefined, d.expiresAt || null],
    );
    if (rows[0]) await auditLog(actor, "coupon.update", id, {
      entity: "coupon", entityId: id.toUpperCase(), actorRole: roleOf(actorRole),
      before: beforeCoupon ?? null, after: rows[0],
    });
    return rows[0] ?? null;
  }
  if (resource === "delivery") {
    const d = deliverySchema.parse(body);
    const [beforeDelivery] = await query(
      "SELECT * FROM delivery_settings WHERE id = 1");
    const rows = await query(
      `UPDATE delivery_settings SET areas = COALESCE($1, areas),
         fee_paisa = CASE WHEN $2::boolean THEN $3 ELSE fee_paisa END,
         note = COALESCE($4, note), updated_at = now()
       WHERE id = 1 RETURNING *`,
      [d.areas ?? null, d.feePaisa !== undefined, d.feePaisa ?? null, d.note ?? null],
    );
    if (rows[0]) await auditLog(actor, "delivery.update", "", {
      entity: "settings", entityId: "delivery", actorRole: roleOf(actorRole),
      before: beforeDelivery ?? null, after: rows[0],
    });
    return rows[0] ?? null;
  }
  if (resource === "reviews") {
    const d = reviewModerationSchema.parse(body);
    const [beforeReview] = await query(
      "SELECT * FROM reviews WHERE id = $1", [Number(id)]);
    const rows = await query(
      "UPDATE reviews SET status = $2 WHERE id = $1 RETURNING *",
      [Number(id), d.status],
    );
    if (rows[0]) await auditLog(actor, "review.moderate", `${id} -> ${d.status}`, {
      entity: "review", entityId: id, actorRole: roleOf(actorRole),
      before: beforeReview ?? null, after: rows[0],
    });
    return rows[0] ?? null;
  }
  if (resource === "tickets") {
    const d = ticketStatusSchema.parse(body);
    const [beforeTicket] = await query(
      "SELECT * FROM support_tickets WHERE id = $1", [id]);
    const rows = await query(
      "UPDATE support_tickets SET status = $2, updated_at = now() WHERE id = $1 RETURNING *",
      [id, d.status],
    );
    if (rows[0]) await auditLog(actor, "ticket.status", `${id} -> ${d.status}`, {
      entity: "ticket", entityId: id, actorRole: roleOf(actorRole),
      before: beforeTicket ? { status: beforeTicket.status, priority: beforeTicket.priority, assigned_to: beforeTicket.assigned_to } : null,
      after: { status: rows[0].status, priority: rows[0].priority, assigned_to: rows[0].assigned_to },
    });
    return rows[0] ?? null;
  }
  if (resource === "offers") {
    const d = offerSchema.partial().parse(body);
    if (d.productSlug) await assertProductsExist([d.productSlug]);
    const rows = await query(
      `UPDATE offers SET title = COALESCE($2,title), body = COALESCE($3,body),
         product_slug = COALESCE($4,product_slug),
         is_pinned = COALESCE($5,is_pinned), is_active = COALESCE($6,is_active),
         sort_order = COALESCE($7,sort_order), updated_at = now()
       WHERE id = $1 RETURNING *`,
      [Number(id), d.title ?? null, d.body ?? null, d.productSlug ?? null,
       d.isPinned ?? null, d.isActive ?? null, d.sortOrder ?? null]);
    await auditLog(actor, "offer.update", id);
    return rows[0] ?? null;
  }
  if (resource === "gallery") {
    const d = gallerySchema.partial().parse(body);
    const [beforeGallery] = await query(
      "SELECT * FROM gallery_images WHERE id = $1", [Number(id)]);
    const rows = await query(
      `UPDATE gallery_images SET url = COALESCE($2,url),
         caption = COALESCE($3,caption), sort_order = COALESCE($4,sort_order),
         is_active = COALESCE($5,is_active),
         alt = COALESCE($6,alt), blur_data_url = COALESCE($7,blur_data_url),
         updated_at = now()
       WHERE id = $1 RETURNING *`,
      [Number(id), d.url ?? null, d.caption ?? null,
       d.sortOrder ?? null, d.isActive ?? null,
       d.alt ?? null, d.blurDataUrl ?? null]);
    if (rows[0] && beforeGallery && d.url && d.url !== beforeGallery.url) {
      const { deleteStoredImages } = await import("./image-storage");
      void deleteStoredImages(
        orphanedImageUrls([{ url: beforeGallery.url }], [{ url: d.url }]));
    }
    await auditLog(actor, "gallery.update", id);
    return rows[0] ?? null;
  }
  if (resource === "brands") {
    const d = brandSchema.partial().parse(body);
    const rows = await query(
      `UPDATE brands SET name = COALESCE($2,name),
         tagline = COALESCE($3,tagline), description = COALESCE($4,description),
         logo_url = COALESCE($5,logo_url), is_active = COALESCE($6,is_active),
         updated_at = now()
       WHERE slug = $1 RETURNING *`,
      [id, d.name ?? null, d.tagline ?? null, d.description ?? null,
       d.logoUrl ?? null, d.isActive ?? null]);
    await auditLog(actor, "brand.update", id);
    return rows[0] ?? null;
  }
  if (resource === "collections") {
    const d = collectionSchema.partial().parse(body);
    const rows = await query(
      `UPDATE collections SET name = COALESCE($2,name),
         description = COALESCE($3,description),
         is_active = COALESCE($4,is_active),
         sort_order = COALESCE($5,sort_order), updated_at = now()
       WHERE slug = $1 RETURNING *`,
      [id, d.name ?? null, d.description ?? null,
       d.isActive ?? null, d.sortOrder ?? null]);
    if (!rows[0]) return null;
    if (d.productSlugs) await setCollectionProducts(id, d.productSlugs);
    await auditLog(actor, "collection.update", id);
    const slugs = await query(
      `SELECT product_slug FROM collection_products
        WHERE collection_slug = $1 ORDER BY sort_order`, [id]);
    return { ...rows[0], product_slugs: slugs.map((r) => r.product_slug) };
  }
  if (resource === "content") {
    const d = contentSchema.partial().parse(body);
    const row = await withTransaction(async (client) => {
      const before = await client.query(
        "SELECT * FROM site_content WHERE key = $1", [id]);
      const rows = await client.query(
        `UPDATE site_content SET title = COALESCE($2,title),
           body = COALESCE($3,body), is_published = COALESCE($4,is_published),
           updated_at = now()
         WHERE key = $1 RETURNING *`,
        [id, d.title ?? null, d.body ?? null, d.isPublished ?? null]);
      if (!rows.rows[0]) return null;
      await recordContentHistory(clientExecutor(client), {
        entity: "content", entityId: id, action: "content.update",
        actor, actorRole: roleOf(actorRole),
        before: before.rows[0] ?? null, after: rows.rows[0],
      });
      return rows.rows[0];
    });
    await auditLog(actor, "content.update",
      `${id} published=${d.isPublished ?? "unchanged"}`);
    return row;
  }
  if (resource === "returns") {
    const d = returnUpdateSchema.parse(body);
    const rows = await query(
      `UPDATE return_requests SET status = COALESCE($2,status),
         note = COALESCE($3,note), updated_at = now()
       WHERE id = $1 RETURNING *`,
      [Number(id), d.status ?? null, d.note ?? null]);
    await auditLog(actor, "return.update", `${id} -> ${d.status ?? "note"}`);
    return rows[0] ?? null;
  }
  if (resource === "refunds") {
    const d = refundUpdateSchema.parse(body);
    const rows = await query(
      "UPDATE refunds SET status = $2 WHERE id = $1 RETURNING *",
      [Number(id), d.status]);
    await auditLog(actor, "refund.status", `${id} -> ${d.status}`);
    return rows[0] ?? null;
  }
  if (resource === "notifications") {
    notificationReadSchema.parse(body);
    const rows = await query(
      `UPDATE notifications SET is_read = true
        WHERE id = $1 AND email <> '' AND lower(email) = lower($2)
        RETURNING id, title, body, is_read, created_at`,
      [Number(id), actor]);
    return rows[0] ?? null;
  }
  if (resource === "settings") {
    const d = settingsSchema.parse(body);
    const [beforeSettings] = await query(
      "SELECT * FROM store_settings WHERE id = 1");
    const rows = await query(
      `INSERT INTO store_settings
         (id, store_name, email, phone, address, cod_enabled, online_payments_note)
       VALUES (1,COALESCE($1,''),COALESCE($2,''),COALESCE($3,''),COALESCE($4,''),COALESCE($5,true),COALESCE($6,''))
       ON CONFLICT (id) DO UPDATE SET
         store_name = COALESCE($1, store_settings.store_name),
         email = COALESCE($2, store_settings.email),
         phone = COALESCE($3, store_settings.phone),
         address = COALESCE($4, store_settings.address),
         cod_enabled = COALESCE($5, store_settings.cod_enabled),
         online_payments_note = COALESCE($6, store_settings.online_payments_note),
         updated_at = now()
       RETURNING *`,
      [d.storeName ?? null, d.email ?? null, d.phone ?? null,
       d.address ?? null, d.codEnabled ?? null, d.onlinePaymentsNote ?? null]);
    if (rows[0]) await auditLog(actor, "settings.update", "", {
      entity: "settings", entityId: "store", actorRole: roleOf(actorRole),
      before: beforeSettings ?? null, after: rows[0],
    });
    return rows[0] ?? null;
  }
  throw new Error(`Update not supported for ${resource}`);
}

export async function adminArchive(
  resource: string, id: string, actor: string,
  actorRole: ActorRole = null,
  options: { redirectTo?: string } = {},
): Promise<boolean> {
  if (resource === "products") {
    // Archive is the only product "delete": row/orders/ledger stay,
    // storefront hides it, old URL redirects to redirect_to.
    const roleError = archiveActionError(actorRole);
    if (roleError) throw new AdminResourceError(roleError, 403);
    const redirectTo = options.redirectTo !== undefined
      ? normalizeRedirectTo(options.redirectTo) : null;
    if (options.redirectTo !== undefined && redirectTo === null)
      throw new AdminResourceError(
        "Redirect must be a same-site path like /shop", 400);
    const row = await withTransaction(async (client) => {
      const before = await client.query(
        "SELECT * FROM products WHERE slug = $1", [id]);
      if (!before.rows[0]) return null;
      const rows = await client.query(
        `UPDATE products SET is_active = false,
           archived_at = COALESCE(archived_at, now()),
           archived_by = $2,
           redirect_to = COALESCE($3, redirect_to),
           updated_at = now()
         WHERE slug = $1 RETURNING *`,
        [id, actor, redirectTo]);
      await recordContentHistory(clientExecutor(client), {
        entity: "product", entityId: id, action: "product.archive",
        actor, actorRole: roleOf(actorRole),
        before: before.rows[0], after: rows.rows[0],
      });
      return { before: before.rows[0], after: rows.rows[0] };
    });
    if (row) await auditLog(actor, "product.archive", id, {
      entity: "product", entityId: id, actorRole: roleOf(actorRole),
      before: row.before, after: row.after,
    });
    return row !== null;
  }
  if (resource === "categories") {
    const rows = await query(
      "UPDATE categories SET is_active = false WHERE slug = $1 RETURNING slug", [id]);
    await auditLog(actor, "category.archive", id);
    return rows.length > 0;
  }
  if (resource === "coupons") {
    const [before] = await query(
      "SELECT code, is_active FROM coupons WHERE code = $1", [id.toUpperCase()]);
    const rows = await query(
      "UPDATE coupons SET is_active = false WHERE code = $1 RETURNING code, is_active",
      [id.toUpperCase()]);
    if (rows.length) await auditLog(actor, "coupon.deactivate", id, {
      entity: "coupon", entityId: id.toUpperCase(), actorRole: roleOf(actorRole),
      before: before ?? null, after: rows[0],
    });
    return rows.length > 0;
  }
  if (resource === "gallery") {
    // Real delete (row + uploaded blob); deactivate is PATCH isActive.
    const { deleteGalleryImage } = await import("./gallery");
    return (await deleteGalleryImage(Number(id), actor, roleOf(actorRole))) !== null;
  }
  const deactivate: Record<string, [string, string]> = {
    offers: ["UPDATE offers SET is_active = false, updated_at = now() WHERE id = $1 RETURNING id", "offer.deactivate"],
    brands: ["UPDATE brands SET is_active = false, updated_at = now() WHERE slug = $1 RETURNING slug", "brand.deactivate"],
    collections: ["UPDATE collections SET is_active = false, updated_at = now() WHERE slug = $1 RETURNING slug", "collection.deactivate"],
    content: ["UPDATE site_content SET is_published = false, updated_at = now() WHERE key = $1 RETURNING key", "content.unpublish"],
  };
  if (deactivate[resource]) {
    const [sql, action] = deactivate[resource];
    const numeric = resource === "offers";
    const rows = await query(sql, [numeric ? Number(id) : id]);
    await auditLog(actor, action, id);
    return rows.length > 0;
  }
  if (resource === "orders") {
    // Cancelled-only, idempotent: a second call matches no row -> 404.
    const rows = await query(
      `UPDATE orders SET archived_at = now(), archived_by = $2
        WHERE id = $1 AND status = 'cancelled' AND archived_at IS NULL
        RETURNING id, status, archived_at, archived_by`,
      [id, actor],
    );
    if (rows.length) await auditLog(actor, "order.archive", id, {
      entity: "order", entityId: id, actorRole: roleOf(actorRole),
      after: rows[0],
    });
    return rows.length > 0;
  }
  throw new Error(`Archive not supported for ${resource}`);
}

/**
 * Restore an archived product: clears the archive fields and returns
 * it as INACTIVE (draft). Publishing stays an explicit admin step so
 * the food-info publish gate always runs. No permanent delete exists
 * for products anywhere in this module.
 */
export async function adminRestore(
  resource: string, id: string, actor: string,
  actorRole: ActorRole = null,
): Promise<unknown> {
  if (resource !== "products")
    throw new Error(`Restore not supported for ${resource}`);
  const roleError = archiveActionError(actorRole);
  if (roleError) throw new AdminResourceError(roleError, 403);
  const row = await withTransaction(async (client) => {
    const before = await client.query(
      "SELECT * FROM products WHERE slug = $1 AND archived_at IS NOT NULL",
      [id]);
    if (!before.rows[0]) return null;
    const rows = await client.query(
      `UPDATE products SET archived_at = NULL, archived_by = NULL,
         is_active = false, updated_at = now()
       WHERE slug = $1 RETURNING *`,
      [id]);
    await recordContentHistory(clientExecutor(client), {
      entity: "product", entityId: id, action: "product.restore",
      actor, actorRole: roleOf(actorRole),
      before: before.rows[0], after: rows.rows[0],
    });
    return { before: before.rows[0], after: rows.rows[0] };
  });
  if (!row) return null;
  await auditLog(actor, "product.restore", id, {
    entity: "product", entityId: id, actorRole: roleOf(actorRole),
    before: row.before, after: row.after,
  });
  return row.after;
}
