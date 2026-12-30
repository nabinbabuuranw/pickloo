-- Owner access + stock semantics (2026-12-30). Roles keyed by email;
-- Clerk id links automatically on first sign-in (rbac.ts). ADMIN_EMAILS
-- already grants the same access; this row is the env-independent path.
-- Replace OWNER_EMAIL_HERE with the sign-in email before running manually.
INSERT INTO staff_roles (email, role, department, is_active, created_by)
VALUES ('OWNER_EMAIL_HERE', 'super_admin', 'Owner', true, 'migration-0006')
ON CONFLICT (email) DO UPDATE
  SET role = 'super_admin', department = 'Owner', is_active = true, updated_at = now();
-- stock: NULL = count not entered (sellable, "Availability to confirm",
-- max 10/order). 0 = sold out, buy disabled. Never DEFAULT 0.
COMMENT ON COLUMN products.stock IS
  'NULL = count not entered (sellable, availability to confirm, max 10/order). 0 = sold out.';
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_stock_non_negative;
ALTER TABLE products ADD CONSTRAINT products_stock_non_negative
  CHECK (stock IS NULL OR stock >= 0);
-- UPDATE products SET stock = <count> WHERE slug = 'cute-little-pickloo-250g';
-- UPDATE products SET stock = <count> WHERE slug = 'lovely-medium-pickloo-500g';
-- UPDATE products SET stock = <count> WHERE slug = 'hot-large-pickloo-1000g';
