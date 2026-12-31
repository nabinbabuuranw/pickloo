-- Cancelled orders: archive (remove from admin working list), never delete.
-- archived_at IS NULL is the normal state; aggregates keep seeing the row.
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_by TEXT;
CREATE INDEX IF NOT EXISTS orders_archived_idx ON orders (archived_at);
