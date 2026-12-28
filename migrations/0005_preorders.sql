-- 0005_preorders.sql (2026-12-28)
-- Pre-orders: owner enables per product (allow_preorder) with an
-- optional expected dispatch date. Order lines snapshot is_preorder +
-- dispatch date; stock is NOT deducted at order time and is allocated
-- exactly once later (preorder_allocated) when the batch arrives.
-- Additive, safe on live DB. Rollback: leave in place (defaults off).
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS allow_preorder BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS preorder_dispatch_date DATE;
ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS is_preorder BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS preorder_dispatch_date DATE;
ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS preorder_allocated BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS preorder_allocated_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS order_items_preorder_idx
  ON order_items (preorder_allocated, preorder_dispatch_date)
  WHERE is_preorder;
