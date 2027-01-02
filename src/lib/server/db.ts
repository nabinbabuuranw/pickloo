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

/**
 * Cold-start tolerant pool (Neon compute can take seconds to wake):
 * 15s to connect, 30s client query timeout, 15s server statement
 * timeout, TCP keepAlive so idle clients are not silently dropped
 * by the provider between requests.
 */
export const DB_POOL_CONFIG = {
  max: 3,
  connectionTimeoutMillis: 15000,
  idleTimeoutMillis: 30000,
  query_timeout: 30000,
  statement_timeout: 15000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
} as const;

/** Tri-state database probe result: ok / still waking / genuinely down. */
export type DbState = "ok" | "warming" | "down";

/** Transient connection failures worth a retry (never SQL errors). */
export function isTransientDbError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  if (!e) return false;
  if (["ECONNRESET","ETIMEDOUT","ECONNREFUSED","EPIPE","EAI_AGAIN","57P03","57P01","08000","08003","08006","08001","08004"].includes(e.code ?? "")) return true;
  return /connection terminated|timeout expired|server closed the connection|terminating connection|socket hang up|connection error/i.test(e.message ?? "");
}

/**
 * Classify a probe failure: transient/cold-start shapes (connect
 * timeouts, refused/reset while the compute wakes, statement timeout,
 * schema not bootstrapped yet on a fresh DB) are `warming` — retrying
 * shortly is expected to work. Auth/config/SQL errors are `down`.
 */
export function classifyDbError(err: unknown): Exclude<DbState, "ok"> {
  const e = err as { code?: string; message?: string } | null;
  if (!e) return "down";
  if (isTransientDbError(err)) return "warming";
  // 42P01 undefined_table: fresh DB, bootstrap has not run yet.
  // 57014 query_canceled: statement timeout while waking.
  if (e.code === "42P01" || e.code === "57014") return "warming";
  if (/db ping timeout|catalogue ping timeout|timeout/i.test(e.message ?? ""))
    return "warming";
  return "down";
}

/** Exponential-ish backoff between transient retries: 250ms, 750ms, … */
export function dbRetryDelayMs(attempt: number): number {
  return 250 * 3 ** Math.max(0, attempt);
}

export interface DbRetryOptions {
  retries?: number;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Retry ONLY transient connection failures, with backoff. Used for
 * schema bootstrap (idempotent DDL + ON CONFLICT seeds, safe to
 * replay) and for read queries. Writes are never replayed.
 */
export async function withDbRetry<T>(
  fn: () => Promise<T>,
  options: number | DbRetryOptions = 1,
): Promise<T> {
  const retries = typeof options === "number" ? options : options.retries ?? 1;
  const sleep = (typeof options === "object" && options.sleep) ||
    ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let attempt = 0;
  for (;;) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries || !isTransientDbError(err)) throw err;
      await sleep(dbRetryDelayMs(attempt));
      attempt += 1;
    }
  }
}

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

function getPool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  if (!pool) {
    pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ...DB_POOL_CONFIG,
    ssl: process.env.DATABASE_URL.includes("sslmode=disable")
      ? undefined
      : { rejectUnauthorized: false },
    });
    // An idle client erroring (provider closed it during sleep) must
    // never crash the process: log and let the pool replace it.
    pool.on("error", (err) => {
      console.error("[db] idle pool client error (pool will replace it):", err.message);
    });
  }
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
-- Cancelled-order archive (2026-12-31): admin working-list filter only.
-- Row, totals and aggregates untouched; no hard delete.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS archived_by TEXT;
CREATE INDEX IF NOT EXISTS orders_archived_idx ON orders (archived_at);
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
-- Packing state per order (staff). claimed_by holds the box right now;
-- checked_lines is a JSON array of order_items ids already packed.
CREATE TABLE IF NOT EXISTS order_packing (
  order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  claimed_by TEXT NOT NULL DEFAULT '',
  claimed_at TIMESTAMPTZ,
  packed_by TEXT NOT NULL DEFAULT '',
  packed_at TIMESTAMPTZ,
  checked_lines JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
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

-- Pre-orders (2026-12-28): owner-enabled per product; order lines
-- snapshot pre-order + dispatch date and allocate stock exactly
-- once when the batch arrives. Additive only, default off.
ALTER TABLE products ADD COLUMN IF NOT EXISTS allow_preorder BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS preorder_dispatch_date DATE;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS is_preorder BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS preorder_dispatch_date DATE;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS preorder_allocated BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS preorder_allocated_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS order_items_preorder_idx
  ON order_items (preorder_allocated, preorder_dispatch_date)
  WHERE is_preorder;

-- Support assistant budget and unanswered questions (2026-12-28).
-- One usage row per day; gaps are redacted questions it handed off.
CREATE TABLE IF NOT EXISTS ai_usage (
  day DATE PRIMARY KEY,
  requests INTEGER NOT NULL DEFAULT 0,
  input_chars BIGINT NOT NULL DEFAULT 0,
  output_chars BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ai_gaps (
  id BIGSERIAL PRIMARY KEY,
  question TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_gaps_created_idx ON ai_gaps (created_at DESC);
-- Owner notification recipients, managed in Admin -> Settings.
-- Table wins over env fallback when enabled rows exist for a channel.
CREATE TABLE IF NOT EXISTS notification_recipients (
  id BIGSERIAL PRIMARY KEY,
  channel TEXT NOT NULL CHECK (channel IN ('email','whatsapp')),
  value TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (channel, value)
);
CREATE TABLE IF NOT EXISTS notification_recipients_seed (id INTEGER PRIMARY KEY);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM notification_recipients_seed WHERE id = 1) THEN
    INSERT INTO notification_recipients (channel, value, label) VALUES
      ('email','iconiquepickloo@gmail.com','Owner email'),
      ('whatsapp','9779716311232','Pickloo shop'),
      ('whatsapp','48459080527','Extra WhatsApp')
    ON CONFLICT (channel, value) DO NOTHING;
    INSERT INTO notification_recipients_seed (id) VALUES (1);
  END IF;
END $$;
-- CHECK constraints after verifying distinct values are within the sets.
-- Runtime bootstrap adds these only when existing data already complies.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM orders WHERE status NOT IN ('pending','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled','return_requested','returned','refunded'))
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_status_check') THEN
    ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('pending','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled','return_requested','returned','refunded'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM orders WHERE payment_status NOT IN ('pending','payment_pending','paid','collected','refunded','failed'))
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_payment_status_check') THEN
    ALTER TABLE orders ADD CONSTRAINT orders_payment_status_check CHECK (payment_status IN ('pending','payment_pending','paid','collected','refunded','failed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM orders WHERE total_paisa < 0 OR subtotal_paisa < 0 OR discount_paisa < 0 OR delivery_paisa < 0)
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_amounts_check') THEN
    ALTER TABLE orders ADD CONSTRAINT orders_amounts_check CHECK (total_paisa >= 0 AND subtotal_paisa >= 0 AND discount_paisa >= 0 AND delivery_paisa >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM order_items WHERE quantity <= 0 OR unit_price_paisa < 0)
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='order_items_amounts_check') THEN
    ALTER TABLE order_items ADD CONSTRAINT order_items_amounts_check CHECK (quantity > 0 AND unit_price_paisa >= 0);
  END IF;
END $$;
-- Product archive + content history + image alt/blur (2027-01-01,
-- migration 0010). Archive never deletes: archived_at hides the
-- product, redirect_to (same-site only, default /shop) takes its URL.
ALTER TABLE products ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE products ADD COLUMN IF NOT EXISTS archived_by TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS redirect_to TEXT NOT NULL DEFAULT '/shop';
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_alt TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_blur_data_url TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS products_archived_idx
  ON products (archived_at) WHERE archived_at IS NOT NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_redirect_to_check') THEN
    ALTER TABLE products ADD CONSTRAINT products_redirect_to_check
      CHECK (redirect_to LIKE '/%' AND redirect_to NOT LIKE '//%'
             AND position(chr(92) IN redirect_to) = 0
             AND redirect_to !~ '[[:space:]]' AND length(redirect_to) <= 500);
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS content_history (
  id BIGSERIAL PRIMARY KEY,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT '',
  before_json JSONB,
  after_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS content_history_entity_idx
  ON content_history (entity, entity_id, created_at DESC);
ALTER TABLE gallery_images ADD COLUMN IF NOT EXISTS alt TEXT NOT NULL DEFAULT '';
ALTER TABLE gallery_images ADD COLUMN IF NOT EXISTS blur_data_url TEXT NOT NULL DEFAULT '';
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS restock_items BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS restocked_at TIMESTAMPTZ;
-- Account order claims (Option B, migration 0011). Hashed codes only.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS claimed_via TEXT;
CREATE TABLE IF NOT EXISTS order_claim_codes (
  order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  consumed_at TIMESTAMPTZ
);
-- Owner setup values (Track B, migration 0012). Additive, no seed:
-- no row = not confirmed = hidden on the storefront. No credentials.
CREATE TABLE IF NOT EXISTS setup_values (
  key TEXT PRIMARY KEY CHECK (key IN (
    'support_hours', 'food_licence_no',
    'return_window_hours', 'refund_working_days',
    'prices_snapshot', 'prices_confirmed_at', 'policies_approved_at'
  )),
  value TEXT NOT NULL,
  updated_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Checkout funnel (migration 0013): counts only, no PII.
CREATE TABLE IF NOT EXISTS checkout_events (
  id BIGSERIAL PRIMARY KEY,
  attempt_id TEXT NOT NULL,
  event TEXT NOT NULL CHECK (event IN
    ('details_valid','auth_shown','auth_done','order_created','auth_abandoned')),
  payment_method TEXT NOT NULL DEFAULT '',
  item_count INTEGER NOT NULL DEFAULT 0,
  subtotal_paisa INTEGER NOT NULL DEFAULT 0,
  user_agent_class TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS checkout_events_event_idx ON checkout_events (event, created_at);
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
  // Bootstrap gets the transient-retry-with-backoff treatment: the
  // DDL is idempotent and seeds are ON CONFLICT DO NOTHING, so
  // replaying after a cold-start connection drop is safe.
  schemaReady ??= withDbRetry(
    async () => {
      await getPool().query(SCHEMA);
      await seedCatalogue();
      await seedAdminModules();
    },
    { retries: 2 },
  ).catch((err) => {
    schemaReady = null; // allow a later call to retry the bootstrap
    throw err;
  });
  return schemaReady;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  // Bootstrap OUTSIDE the read retry: ensureSchema has its own
  // transient backoff, and a read retry must not replay the DDL.
  await ensureSchema();
  const run = async () => {
    const result = await getPool().query<T>(text, params as never[]);
    return result.rows;
  };
  // Retry transient failures for reads only; writes are never replayed.
  return /^\s*(select|with)\b/i.test(text) ? withDbRetry(run) : run();
}

/**
 * Raw pool query with NO schema bootstrap and NO retry. For bounded
 * health probes only — a probe must never trigger the full DDL
 * bootstrap (that was the cold-start flap: health checks piling onto
 * a waking database and reporting it unhealthy).
 */
export async function queryRaw<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query<T>(text, params as never[]);
  return result.rows;
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  await ensureSchema();
  // Acquiring a client is safe to retry (no writes have happened).
  const client = await withDbRetry(() => getPool().connect());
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

/**
 * Live DB ping: direct pool query via queryRaw (no schema bootstrap),
 * bounded so a hung connection cannot hang the health check.
 * Tri-state: a cold-start timeout/refusal is `warming`, not `down`.
 * Unconfigured counts as `down` (callers gate on dbConfigured first).
 */
export async function pingDatabase(timeoutMs = 3000): Promise<DbState> {
  if (!dbConfigured) return "down";
  try {
    await Promise.race([
      queryRaw("SELECT 1"),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("db ping timeout")), timeoutMs)),
    ]);
    return "ok";
  } catch (err) {
    return classifyDbError(err);
  }
}
