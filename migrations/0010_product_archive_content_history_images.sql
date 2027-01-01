-- 0010_product_archive_content_history_images.sql (2027-01-01)
-- Stages 2-4 backend, additive only. Rollback: leave in place
-- (extra columns/table are harmless), or with owner approval drop
-- content_history and the added columns after a backup.
--
-- Product archive: archived_at IS NULL is the normal state. Archiving
-- hides the product from the storefront and redirects its old URL to
-- redirect_to (default /shop); the row, orders and stock ledger are
-- never deleted. redirect_to is same-site paths only (no open
-- redirect), enforced here and in src/lib/product-archive.ts.
ALTER TABLE products ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE products ADD COLUMN IF NOT EXISTS archived_by TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS redirect_to TEXT NOT NULL DEFAULT '/shop';
-- Primary-image alt/blur for the legacy single `image` field; the
-- ordered `images` JSONB carries {url, alt, cardUrl, blurDataUrl}.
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

-- Content history: full before/after snapshots for product and
-- site-content mutations (audit_logs keeps the human-readable diff).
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

-- Gallery images get real alt text + blur placeholder (caption is a
-- display caption, not alt text).
ALTER TABLE gallery_images ADD COLUMN IF NOT EXISTS alt TEXT NOT NULL DEFAULT '';
ALTER TABLE gallery_images ADD COLUMN IF NOT EXISTS blur_data_url TEXT NOT NULL DEFAULT '';

-- Refund restock opt-in (default off).
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS restock_items BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS restocked_at TIMESTAMPTZ;
