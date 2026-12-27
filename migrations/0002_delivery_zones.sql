-- PICKLOO migration 0002 — DB delivery zones + guest ticket phone (2026-12-27, zip-core replace)
-- Additive only: one new table + three new orders columns. No zones are
-- seeded (served districts/fees are owner decisions, entered in
-- /admin/zones); while no zone is active checkout keeps today's
-- phone-confirmed delivery flow. Mirrored in the db.ts bootstrap.
-- Rollback: leave in place (harmless), or with owner approval + backup
-- drop delivery_zones and the three orders columns.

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
