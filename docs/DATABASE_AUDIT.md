# PICKLOO — Database Audit (Phase 0, 2026-12-27)

Source: code-derived from `src/lib/server/db.ts` (schema bootstrap) plus live
API responses. Direct live-DB inspection was NOT done in this audit (no
credentials handled); row counts and live constraints beyond API behaviour are
**unverified**.

## Engine & access
- Neon Postgres (Singapore, free plan) via Vercel Storage; `DATABASE_URL`
  server-only env var. `pg` Pool, max 5 connections, SSL with
  `rejectUnauthorized:false` unless sslmode=disable (see SECURITY_AUDIT).
- Env-guarded: no DATABASE_URL → APIs return 503 DB_NOT_CONFIGURED and the
  site uses labelled demo fallback. Live: DB configured (health + products +
  order track verified).
- Schema: lazy idempotent bootstrap (`CREATE TABLE IF NOT EXISTS` + additive
  `ALTER ... ADD COLUMN IF NOT EXISTS`) on first query, cached promise,
  retry after transient failure. Catalogue seed inserts categories/products/
  DEMO10 coupon/delivery settings with ON CONFLICT DO NOTHING (stock NULL).
- No migration tool/history. `supabase/migrations/0001_initial_schema.sql`
  and the Supabase project are unused leftovers from an earlier architecture.

## Tables (21)
Commerce: orders, order_items, order_status_history, addresses, categories,
products, coupons, delivery_settings (singleton id=1), reviews.
Support/comms: support_tickets (messages JSONB legacy + ticket_messages
thread), ticket_messages, contact_messages, newsletter_subscribers,
notifications.
Ops/RBAC: staff_roles (email PK, role CHECK), stock_movements, deliveries
(order_id UNIQUE), payments, refunds, expenses, audit_logs.

## Relations & integrity
- FKs with ON DELETE CASCADE: order_items/order_status_history/deliveries/
  payments/refunds → orders; ticket_messages → support_tickets;
  stock_movements → products(slug).
- No FK: orders.clerk_user_id / addresses.clerk_user_id / reviews.clerk_user_id
  (Clerk is external IdP — expected), products.category_slug → categories
  (soft reference), orders.assigned_staff_email / deliveries.assigned_to /
  support_tickets.assigned_to (email strings, no FK to staff_roles).
- CHECKs: reviews.rating 1–5, staff_roles.role enum, expenses.amount ≥ 0.
- Money: integer paisa everywhere (no floats). Stock: nullable integer,
  NULL = unknown, never fabricated.
- Unique: orders.id (PKL-XXXXXX), partial unique index on
  orders.idempotency_key, coupons.code, categories/products slug,
  staff_roles.email, newsletter email, deliveries.order_id.
- Indexes: orders(clerk_user_id), orders(phone), addresses(clerk_user_id),
  stock_movements(product_slug, created_at DESC), deliveries(assigned_to,
  status), payments(order_id), ticket_messages(ticket_id, id),
  notifications(clerk_user_id, is_read) + (lower(email), is_read).
- Missing indexes (low volume today): orders(status/created_at),
  support_tickets(status), reviews(product_slug,status), audit_logs(created_at).

## Data state (verified via API)
- 3 products seeded, stock NULL, prices 47500/95000/180000 paisa.
- Test order PKL-123386 exists (QA order, Rs.475 COD) — owner to cancel.
- DEMO10 coupon seeded active (10%, min Rs.500, 2026-12-01–2027-12-31);
  keep/rename decision pending. Usage limits not enforced in pricing.
- Delivery settings: fee NULL, areas empty, note "confirmed by phone".

## Risks / recommendations (Phase 1+ proposals, not done)
1. Adopt versioned migrations (even plain numbered SQL files applied in
   order) before schema grows; keep bootstrap as safety net only.
2. Verify Neon backup/PITR on free plan and document a restore runbook;
   test a restore into a branch. Unverified today.
3. Add missing indexes above; add FK or validation for category_slug and
   staff email references; enforce coupon usage limits transactionally.
4. Decide retention for audit_logs/contact_messages/newsletter (PII).
5. Remove or archive unused Supabase artefacts to avoid confusion
   (owner approval; nothing deleted in Phase 0).
