import { z } from "zod";
import { query } from "./db";
import { auditLog } from "./audit";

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
  isActive: z.boolean().optional(),
  image: z.string().max(500).optional(),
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

export async function adminList(resource: string): Promise<unknown> {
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
    case "audit":
      return query("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200");
    case "customers":
      return query(
        `SELECT clerk_user_id, MAX(customer_name) AS name, phone,
                MAX(email) AS email, COUNT(*)::int AS orders,
                COALESCE(SUM(total_paisa),0)::bigint AS total_paisa,
                MAX(created_at) AS last_order_at
           FROM orders GROUP BY clerk_user_id, phone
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
        `SELECT (SELECT COUNT(*)::int FROM products WHERE is_active) AS products,
                (SELECT COUNT(*)::int FROM support_tickets WHERE status NOT IN ('resolved','closed')) AS open_tickets,
                (SELECT COUNT(*)::int FROM newsletter_subscribers) AS subscribers,
                (SELECT COUNT(*)::int FROM reviews WHERE status = 'pending') AS pending_reviews`,
      );
      return { ...totals, ...counts };
    }
    default:
      return null;
  }
}

export async function adminCreate(
  resource: string, body: unknown, actor: string,
): Promise<unknown> {
  if (resource === "products") {
    const d = productSchema.parse(body);
    const rows = await query(
      `INSERT INTO products (slug, name, weight_grams, price_paisa, compare_at_paisa,
         stock, is_active, image, category_slug, description, sku,
         ingredients, allergens, net_weight, shelf_life, storage_instructions, food_licence)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING *`,
      [d.slug, d.name, d.weightGrams, d.pricePaisa, d.compareAtPaisa ?? null,
       d.stock ?? null, d.isActive ?? true, d.image ?? "",
       d.categorySlug ?? "chicken-pickle", d.description ?? "", d.sku ?? "",
       d.ingredients ?? "", d.allergens ?? "", d.netWeight ?? "",
       d.shelfLife ?? "", d.storage ?? "", d.foodLicence ?? ""],
    );
    await auditLog(actor, "product.create", d.slug);
    return rows[0];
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
    await auditLog(actor, "coupon.create", d.code);
    return rows[0];
  }
  throw new Error(`Create not supported for ${resource}`);
}

export async function adminUpdate(
  resource: string, id: string, body: unknown, actor: string,
): Promise<unknown> {
  if (resource === "products") {
    const d = productSchema.partial().parse(body);
    const rows = await query(
      `UPDATE products SET
         name = COALESCE($2, name), weight_grams = COALESCE($3, weight_grams),
         price_paisa = COALESCE($4, price_paisa),
         compare_at_paisa = CASE WHEN $5::boolean THEN $6 ELSE compare_at_paisa END,
         stock = CASE WHEN $7::boolean THEN $8 ELSE stock END,
         is_active = COALESCE($9, is_active), image = COALESCE($10, image),
         category_slug = COALESCE($11, category_slug),
         description = COALESCE($12, description), sku = COALESCE($13, sku),
         ingredients = COALESCE($14, ingredients), allergens = COALESCE($15, allergens),
         net_weight = COALESCE($16, net_weight), shelf_life = COALESCE($17, shelf_life),
         storage_instructions = COALESCE($18, storage_instructions),
         food_licence = COALESCE($19, food_licence),
         updated_at = now()
       WHERE slug = $1 RETURNING *`,
      [id, d.name ?? null, d.weightGrams ?? null, d.pricePaisa ?? null,
       d.compareAtPaisa !== undefined, d.compareAtPaisa ?? null,
       d.stock !== undefined, d.stock ?? null,
       d.isActive ?? null, d.image ?? null, d.categorySlug ?? null,
       d.description ?? null, d.sku ?? null,
       d.ingredients ?? null, d.allergens ?? null, d.netWeight ?? null,
       d.shelfLife ?? null, d.storage ?? null, d.foodLicence ?? null],
    );
    await auditLog(actor, "product.update", id);
    return rows[0] ?? null;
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
    await auditLog(actor, "coupon.update", id);
    return rows[0] ?? null;
  }
  if (resource === "delivery") {
    const d = deliverySchema.parse(body);
    const rows = await query(
      `UPDATE delivery_settings SET areas = COALESCE($1, areas),
         fee_paisa = CASE WHEN $2::boolean THEN $3 ELSE fee_paisa END,
         note = COALESCE($4, note), updated_at = now()
       WHERE id = 1 RETURNING *`,
      [d.areas ?? null, d.feePaisa !== undefined, d.feePaisa ?? null, d.note ?? null],
    );
    await auditLog(actor, "delivery.update", "");
    return rows[0] ?? null;
  }
  if (resource === "reviews") {
    const d = reviewModerationSchema.parse(body);
    const rows = await query(
      "UPDATE reviews SET status = $2 WHERE id = $1 RETURNING *",
      [Number(id), d.status],
    );
    await auditLog(actor, "review.moderate", `${id} -> ${d.status}`);
    return rows[0] ?? null;
  }
  if (resource === "tickets") {
    const d = ticketStatusSchema.parse(body);
    const rows = await query(
      "UPDATE support_tickets SET status = $2, updated_at = now() WHERE id = $1 RETURNING *",
      [id, d.status],
    );
    await auditLog(actor, "ticket.status", `${id} -> ${d.status}`);
    return rows[0] ?? null;
  }
  throw new Error(`Update not supported for ${resource}`);
}

export async function adminArchive(
  resource: string, id: string, actor: string,
): Promise<boolean> {
  if (resource === "products") {
    const rows = await query(
      "UPDATE products SET is_active = false, updated_at = now() WHERE slug = $1 RETURNING slug",
      [id]);
    await auditLog(actor, "product.archive", id);
    return rows.length > 0;
  }
  if (resource === "categories") {
    const rows = await query(
      "UPDATE categories SET is_active = false WHERE slug = $1 RETURNING slug", [id]);
    await auditLog(actor, "category.archive", id);
    return rows.length > 0;
  }
  if (resource === "coupons") {
    const rows = await query(
      "UPDATE coupons SET is_active = false WHERE code = $1 RETURNING code",
      [id.toUpperCase()]);
    await auditLog(actor, "coupon.deactivate", id);
    return rows.length > 0;
  }
  throw new Error(`Archive not supported for ${resource}`);
}
