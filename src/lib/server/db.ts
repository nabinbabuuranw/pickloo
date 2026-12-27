import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { CATEGORIES, PRODUCTS } from "@/lib/products";
import {
  BRAND_SEED, CONTENT_SEED, GALLERY_SEED, STORE_SETTINGS_SEED,
} from "@/lib/site-content";

/**
 * Postgres access (Neon via Vercel Storage). Active only when DATABASE_URL
 * is set; without it every API route returns 503 and the site keeps its
 * clearly-labelled demo fallback. Schema is bootstrapped lazily and
 * idempotently on first query (cached promise) — no migration step needed
 * for provisioning. Server-only: never import from client components.
 */
export const dbConfigured = Boolean(process.env.DATABASE_URL);

export const DB_POOL_CONFIG = {
  max: 3,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
  query_timeout: 10000,
  statement_timeout: 10000,
  keepAlive: true,
} as const;

/** Transient connection failures worth one retry (never SQL errors). */
export function isTransientDbError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  if (!e) return false;
  if (["ECONNRESET","ETIMEDOUT","ECONNREFUSED","EPIPE","57P03","08000","08003","08006","08001","08004"].includes(e.code ?? "")) return true;
  return /connection terminated|timeout expired|server closed the connection|terminating connection/i.test(e.message ?? "");
}

export async function withDbRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  try { return await fn(); } catch (err) {
    if (retries > 0 && isTransientDbError(err)) {
      await new Promise((r) => setTimeout(r, 250));
      return withDbRetry(fn, retries - 1);
    }
    throw err;
  }
}

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

function getPool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  pool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    ...DB_POOL_CONFIG,
    ssl: process.env.DATABASE_URL.includes("sslmode=disable")
      ? undefined
      : { rejectUnauthorized: false },
  });
  return pool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  clerk_user_id TEXT,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  province TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  municipality TEXT NOT NULL DEFAULT '',
  ward TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  locality TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  subtotal_paisa INTEGER NOT NULL,
  discount_paisa INTEGER NOT NULL DEFAULT 0,
  coupon_code TEXT NOT NULL DEFAULT '',
  delivery_paisa INTEGER NOT NULL DEFAULT 0,
  total_paisa INTEGER NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_clerk_user_idx ON orders (clerk_user_id);
CREATE INDEX IF NOT EXISTS orders_phone_idx ON orders (phone);
CREATE TABLE IF NOT EXISTS order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_slug TEXT NOT NULL,
  product_name TEXT NOT NULL,
  weight_grams INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price_paisa INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS order_status_history (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS email_attempts (
  id BIGSERIAL PRIMARY KEY,
  kind TEXT NOT NULL,
  reference TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS addresses (
  id TEXT PRIMARY KEY,
  clerk_user_id TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  province TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  municipality TEXT NOT NULL DEFAULT '',
  ward TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  locality TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS addresses_clerk_user_idx ON addresses (clerk_user_id);
CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY,
  clerk_user_id TEXT,
  customer_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Other',
  priority TEXT NOT NULL DEFAULT 'normal',
  status TEXT NOT NULL DEFAULT 'open',
  order_id TEXT NOT NULL DEFAULT '',
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  email TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS contact_messages (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS categories (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS products (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  weight_grams INTEGER NOT NULL,
  price_paisa INTEGER NOT NULL,
  compare_at_paisa INTEGER,
  stock INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  image TEXT NOT NULL DEFAULT '',
  category_slug TEXT NOT NULL DEFAULT 'chicken-pickle',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'percent',
  value INTEGER NOT NULL,
  min_subtotal_paisa INTEGER NOT NULL DEFAULT 0,
  usage_limit INTEGER,
  per_customer_limit INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  starts_at DATE,
  expires_at DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS delivery_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  areas TEXT NOT NULL DEFAULT '',
  fee_paisa INTEGER,
  note TEXT NOT NULL DEFAULT 'Delivery charge confirmed by phone',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS reviews (
  id BIGSERIAL PRIMARY KEY,
  clerk_user_id TEXT,
  customer_name TEXT NOT NULL DEFAULT '',
  product_slug TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS orders_idempotency_idx
  ON orders (idempotency_key) WHERE idempotency_key IS NOT NULL;
-- Role dashboards phase (2026-12-27): RBAC + department tables, additive.
ALTER TABLE products ADD COLUMN IF NOT EXISTS sku TEXT NOT NULL DEFAULT '';
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS assigned_to TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS assigned_staff_email TEXT NOT NULL DEFAULT '';
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS stock_deducted BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS stock_restored BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS staff_roles (
  email TEXT PRIMARY KEY,
  clerk_user_id TEXT,
  role TEXT NOT NULL CHECK (role IN ('super_admin','staff','support','inventory','delivery','finance')),
  department TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS stock_movements (
  id BIGSERIAL PRIMARY KEY,
  product_slug TEXT NOT NULL REFERENCES products(slug) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  stock_after INTEGER,
  reason TEXT NOT NULL DEFAULT '',
  actor TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stock_movements_product_idx ON stock_movements (product_slug, created_at DESC);
CREATE TABLE IF NOT EXISTS deliveries (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  assigned_to TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT NOT NULL DEFAULT '',
  failed_reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS deliveries_assigned_idx ON deliveries (assigned_to, status);
CREATE TABLE IF NOT EXISTS payments (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL DEFAULT 'cod',
  amount_paisa INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'collected',
  reference TEXT NOT NULL DEFAULT '',
  actor TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_order_idx ON payments (order_id);
CREATE TABLE IF NOT EXISTS refunds (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount_paisa INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'recorded',
  actor TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS expenses (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  amount_paisa INTEGER NOT NULL CHECK (amount_paisa >= 0),
  spent_on DATE NOT NULL DEFAULT CURRENT_DATE,
  note TEXT NOT NULL DEFAULT '',
  actor TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ticket_messages (
  id BIGSERIAL PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author TEXT NOT NULL DEFAULT '',
  author_email TEXT NOT NULL DEFAULT '',
  is_staff BOOLEAN NOT NULL DEFAULT false,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ticket_messages_ticket_idx ON ticket_messages (ticket_id, id);
CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  clerk_user_id TEXT,
  email TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (clerk_user_id, is_read);
CREATE INDEX IF NOT EXISTS notifications_email_idx ON notifications (lower(email), is_read);
-- Phase 1 (2026-12-27): coupon usage enforcement + product food info, additive.
CREATE TABLE IF NOT EXISTS coupon_usage (
  id BIGSERIAL PRIMARY KEY,
  coupon_code TEXT NOT NULL REFERENCES coupons(code) ON DELETE CASCADE,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  clerk_user_id TEXT,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  discount_paisa INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS coupon_usage_code_idx ON coupon_usage (coupon_code);
CREATE INDEX IF NOT EXISTS coupon_usage_customer_idx
  ON coupon_usage (coupon_code, phone);
ALTER TABLE products ADD COLUMN IF NOT EXISTS ingredients TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS allergens TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS net_weight TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS shelf_life TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS storage_instructions TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS food_licence TEXT NOT NULL DEFAULT '';

-- Zip-core replace (2026-12-27): DB delivery zones + order delivery
-- snapshot, additive only. No zones are seeded: served districts/fees
-- are owner decisions entered in /admin/zones. While no zone is
-- active, checkout keeps the phone-confirmed flow.
CREATE TABLE IF NOT EXISTS delivery_zones (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  areas TEXT NOT NULL DEFAULT '',
  districts TEXT[] NOT NULL DEFAULT '{}',
  fee_paisa INTEGER CHECK (fee_paisa IS NULL OR fee_paisa >= 0),
  free_above_paisa INTEGER CHECK (free_above_paisa IS NULL OR free_above_paisa >= 0),
  is_active BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS delivery_zones_active_idx
  ON delivery_zones (is_active, sort_order, id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_zone_id BIGINT
  REFERENCES delivery_zones(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_zone_name TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee_status TEXT NOT NULL DEFAULT 'phone';
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';

-- Admin modules (2026-12-27): CMS/offers/gallery/brands/collections/
-- returns/settings, additive only. Seeds are verified facts only
-- (src/lib/site-content.ts); offers/collections/returns start empty.
CREATE TABLE IF NOT EXISTS site_content (
  key TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS offers (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  product_slug TEXT NOT NULL DEFAULT '',
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS offers_pinned_idx ON offers (is_active, is_pinned, sort_order, id);
CREATE TABLE IF NOT EXISTS gallery_images (
  id BIGSERIAL PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  caption TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS brands (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS collections (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS collection_products (
  collection_slug TEXT NOT NULL REFERENCES collections(slug) ON DELETE CASCADE,
  product_slug TEXT NOT NULL REFERENCES products(slug) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_slug, product_slug)
);
CREATE TABLE IF NOT EXISTS return_requests (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS return_requests_order_idx ON return_requests (order_id);
CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  cod_enabled BOOLEAN NOT NULL DEFAULT true,
  online_payments_note TEXT NOT NULL DEFAULT '',
  payment_gateways JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS payment_gateways JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Stock management (Prompt 6, 2026-12-27): ledger-first movements,
-- per-product low-stock threshold, restock purchases, unknown-stock
-- order flag. Additive only; stock NULL still means not counted.
ALTER TABLE products ADD COLUMN IF NOT EXISTS low_stock_threshold INTEGER NOT NULL DEFAULT 10;
ALTER TABLE products ADD COLUMN IF NOT EXISTS images JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS variant TEXT NOT NULL DEFAULT '';
ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT '';
ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS order_id TEXT;
ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'manual';
CREATE INDEX IF NOT EXISTS stock_movements_kind_idx
  ON stock_movements (kind, created_at DESC);
CREATE INDEX IF NOT EXISTS stock_movements_order_idx
  ON stock_movements (order_id) WHERE order_id IS NOT NULL;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS stock_unknown BOOLEAN NOT NULL DEFAULT false;
-- Audit before/after (Prompt 7, 2026-12-27): additive columns only.
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS entity TEXT NOT NULL DEFAULT '';
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS entity_id TEXT NOT NULL DEFAULT '';
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS actor_role TEXT NOT NULL DEFAULT '';
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS before_json JSONB;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS after_json JSONB;
CREATE INDEX IF NOT EXISTS audit_logs_entity_idx
  ON audit_logs (entity, entity_id, created_at DESC);
CREATE TABLE IF NOT EXISTS purchases (
  id BIGSERIAL PRIMARY KEY,
  product_slug TEXT NOT NULL REFERENCES products(slug) ON DELETE CASCADE,
  variant TEXT NOT NULL DEFAULT '',
  supplier TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost_paisa INTEGER CHECK (unit_cost_paisa IS NULL OR unit_cost_paisa >= 0),
  batch TEXT NOT NULL DEFAULT '',
  expiry_date DATE,
  note TEXT NOT NULL DEFAULT '',
  actor TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS purchases_product_idx
  ON purchases (product_slug, created_at DESC);
-- Nepal payment gateways (Prompt 13, 2026-12-28): one row per payment
-- attempt; verified only via provider status/lookup server-to-server.
CREATE TABLE IF NOT EXISTS payment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  gateway TEXT NOT NULL CHECK (gateway IN ('esewa','khalti','fonepay')),
  amount_paisa INTEGER NOT NULL CHECK (amount_paisa > 0),
  our_reference TEXT NOT NULL UNIQUE,
  provider_reference TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'initiated',
  raw_response JSONB,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_attempts_order_idx
  ON payment_attempts (order_id, created_at);
CREATE INDEX IF NOT EXISTS payment_attempts_status_idx
  ON payment_attempts (status, created_at);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS attempt_id UUID
  REFERENCES payment_attempts(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS payments_attempt_idx
  ON payments (attempt_id) WHERE attempt_id IS NOT NULL;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS gateway TEXT NOT NULL DEFAULT 'cod';
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS provider_reference TEXT NOT NULL DEFAULT '';
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS is_manual BOOLEAN NOT NULL DEFAULT true;

-- Per-location delivery (Prompt 15, 2026-12-28): delivery_areas is the
-- only pricing source (one row per district+area, owner-entered in
-- /admin/shipping). delivery_zones stays as optional grouping only.
-- Additive; no areas are seeded and no fee/area is invented.
CREATE TABLE IF NOT EXISTS delivery_areas (
  id BIGSERIAL PRIMARY KEY,
  district TEXT NOT NULL,
  area_name TEXT NOT NULL,
  fee_paisa INTEGER NOT NULL CHECK (fee_paisa >= 0),
  free_above_paisa INTEGER CHECK (free_above_paisa IS NULL OR free_above_paisa >= 0),
  min_order_paisa INTEGER CHECK (min_order_paisa IS NULL OR min_order_paisa >= 0),
  eta_days INTEGER CHECK (eta_days IS NULL OR (eta_days >= 0 AND eta_days <= 60)),
  cod_allowed BOOLEAN NOT NULL DEFAULT true,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  zone_id BIGINT REFERENCES delivery_zones(id) ON DELETE SET NULL,
  zone_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (district, area_name)
);
CREATE INDEX IF NOT EXISTS delivery_areas_active_idx
  ON delivery_areas (active, district, sort_order, id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_area_id BIGINT
  REFERENCES delivery_areas(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_area_name TEXT NOT NULL DEFAULT '';
-- One-time zones -> areas backfill, ONLY where a zone fee exists (null
-- fee = phone-confirmed, skipped; nothing invented). Area name = zone
-- name, one area per zone district. Marker-guarded so it runs once
-- (deleted areas never resurrect) + ON CONFLICT DO NOTHING, so it is
-- idempotent even under concurrent first queries.
CREATE TABLE IF NOT EXISTS delivery_area_backfill_done (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  done_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM delivery_area_backfill_done) THEN
    INSERT INTO delivery_areas
      (district, area_name, fee_paisa, free_above_paisa, cod_allowed,
       active, sort_order, zone_id, zone_name)
    SELECT d.district, z.name, z.fee_paisa, z.free_above_paisa, true,
           z.is_active, z.sort_order, z.id, z.name
      FROM delivery_zones z
      CROSS JOIN LATERAL unnest(z.districts) AS d(district)
     WHERE z.fee_paisa IS NOT NULL
       AND btrim(z.name) <> '' AND btrim(d.district) <> ''
    ON CONFLICT (district, area_name) DO NOTHING;
    INSERT INTO delivery_area_backfill_done (id) VALUES (1)
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;
`;

async function seedCatalogue(): Promise<void> {
  const pool = getPool();
  for (const c of CATEGORIES) {
    await pool.query(
      `INSERT INTO categories (slug, name, description) VALUES ($1,$2,$3)
       ON CONFLICT (slug) DO NOTHING`,
      [c.slug, c.name, c.description],
    );
  }
  for (const product of PRODUCTS) {
    // Stock stays NULL (unknown) — never fabricate inventory.
    await pool.query(
      `INSERT INTO products (slug, name, weight_grams, price_paisa, compare_at_paisa,
         stock, is_active, image, category_slug, description)
       VALUES ($1,$2,$3,$4,$5,NULL,true,$6,$7,$8)
       ON CONFLICT (slug) DO NOTHING`,
      [product.slug, product.name, product.weightGrams, product.pricePaisa,
       product.originalPricePaisa, product.image, product.category, product.description],
    );
  }
  // No coupon seed: DEMO10 placeholder removed (Phase 1). Coupons are
  // created by the owner in admin only; an existing live DEMO10 row, if
  // present, must be deactivated in admin (flagged on /admin/launch).
  await pool.query(
    `INSERT INTO delivery_settings (id, areas, fee_paisa, note)
     VALUES (1, '', NULL, 'Delivery charge confirmed by phone')
     ON CONFLICT (id) DO NOTHING`,
  );
}


async function seedAdminModules(): Promise<void> {
  const pool = getPool();
  // CMS blocks start empty + unpublished (static copy stays the fallback).
  for (const c of CONTENT_SEED) {
    await pool.query(
      `INSERT INTO site_content (key, title, body, is_published)
       VALUES ($1,$2,'',false) ON CONFLICT (key) DO NOTHING`,
      [c.key, c.title],
    );
  }
  await pool.query(
    `INSERT INTO brands (slug, name, tagline, description, logo_url)
     VALUES ($1,$2,$3,$4,$5) ON CONFLICT (slug) DO NOTHING`,
    [BRAND_SEED.slug, BRAND_SEED.name, BRAND_SEED.tagline,
     BRAND_SEED.description, BRAND_SEED.logoUrl],
  );
  await pool.query(
    `INSERT INTO store_settings
       (id, store_name, email, phone, address, cod_enabled, online_payments_note)
     VALUES (1,$1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
    [STORE_SETTINGS_SEED.storeName, STORE_SETTINGS_SEED.email,
     STORE_SETTINGS_SEED.phone, STORE_SETTINGS_SEED.address,
     STORE_SETTINGS_SEED.codEnabled, STORE_SETTINGS_SEED.onlinePaymentsNote],
  );
  for (const [i, img] of GALLERY_SEED.entries()) {
    await pool.query(
      `INSERT INTO gallery_images (url, caption, sort_order)
       VALUES ($1,$2,$3) ON CONFLICT (url) DO NOTHING`,
      [img.url, img.caption, i],
    );
  }
  // No offers/collections/returns seed: owner-created only, never invented.
}

async function ensureSchema(): Promise<void> {
  schemaReady ??= getPool()
    .query(SCHEMA)
    .then(() => seedCatalogue())
    .then(() => seedAdminModules())
    .catch((err) => {
      schemaReady = null; // allow retry after transient failure
      throw err;
    });
  return schemaReady;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const run = async () => {
    await ensureSchema();
    const result = await getPool().query<T>(text, params as never[]);
    return result.rows;
  };
  // Retry transient failures for reads only; writes are never replayed.
  return /^\s*(select|with)\b/i.test(text) ? withDbRetry(run) : run();
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await withDbRetry(async () => {
    await ensureSchema();
    return getPool().connect();
  });
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Live DB ping for /api/health: direct pool query (no schema bootstrap),
 *  bounded so a hung connection cannot hang the health check. */
export async function pingDatabase(timeoutMs = 3000): Promise<boolean> {
  if (!dbConfigured) return false;
  try {
    await Promise.race([
      getPool().query("SELECT 1"),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("db ping timeout")), timeoutMs)),
    ]);
    return true;
  } catch {
    return false;
  }
}
