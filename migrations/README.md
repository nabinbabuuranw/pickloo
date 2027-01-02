# PICKLOO database migrations

Versioned, additive, reversible-by-design schema changes for the Neon
Postgres database. The runtime bootstrap in `src/lib/server/db.ts` remains
as a safety net (idempotent `IF NOT EXISTS` DDL on first query); these
files are the auditable history of that schema.

## Rules

- One numbered file per change: `NNNN_short_name.sql`, applied in order.
- Additive only by default (new tables/columns/indexes). Destructive
  changes (drop/rename/type change) need explicit owner approval, a
  verified backup, and a rollback note in the file header.
- Never edit an applied migration; add a new one.
- Mirror every change into the `SCHEMA` bootstrap in `db.ts` until the
  bootstrap is retired (owner-approved), so fresh environments match.
- No seed of business data in migrations (products/prices/stock/coupons
  are owner-confirmed data entered via admin; catalogue seed in code
  stays `ON CONFLICT DO NOTHING`).

## Apply

```bash
# 1. Backup first — see docs/BACKUP_RESTORE.md (Neon branch or pg_dump).
# 2. Apply with psql using the connection string from Vercel/Neon env.
#    Never paste the real DATABASE_URL into chat, docs, or git.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/0001_baseline.sql
```

`0001`–`0005` are safe on the current production database (all
statements are `IF NOT EXISTS`/additive) and on a fresh database.

## Rollback

- Baseline/additive migrations: rollback = leave in place (extra
  tables/columns are harmless) or, with owner approval, drop the added
  objects in reverse order after a backup.
- Data-affecting migrations must include their own rollback SQL in the
  file header before they are applied.
- Full restore: Neon point-in-time restore to a branch, verify, then
  promote — see `docs/BACKUP_RESTORE.md`.

## History

| File | Date | Change |
|------|------|--------|
| 0001_baseline.sql | 2026-12-27 | Baseline snapshot incl. coupon_usage + product food-info columns (Phase 1) |
| 0002_delivery_zones.sql | 2026-12-27 | delivery_zones table + orders delivery snapshot columns (zip-core replace, additive, no seed) |
| 0003_runtime_schema_sync.sql | 2026-12-28 | Full runtime SCHEMA sync (36 tables: payment_attempts, delivery_areas, purchases, collections, offers, site_content, brands, gallery, email_attempts, returns + added columns), generated from db.ts, additive, no seed |
| 0005_preorders.sql | 2026-12-28 | Pre-orders: products.allow_preorder + dispatch date, order_items pre-order snapshot + allocated flags, additive, default off |
| 0007_order_archive.sql | 2026-12-31 | Cancelled-order archive columns (orders.archived_at/by), additive |
| 0008_notification_recipients.sql | — | notification_recipients table (owner-managed email/WhatsApp recipients) |
| 0009_check_constraints.sql | — | CHECK constraints on orders/order_items status + amounts (only when data complies) |
| 0010_product_archive_content_history_images.sql | 2027-01-01 | Product archive (archived_at/by, redirect_to default /shop), content_history snapshots, product/gallery image alt + blur fields, additive |
| 0011_account_order_claims.sql | 2027-01-01 | Guest-checkout claim codes: orders.claimed_at/via + order_claim_codes (hashed codes only), additive |
| 0012_setup_values.sql | 2027-01-02 | setup_values key/value table for owner-confirmed facts (support hours, food licence, policy numbers, price snapshot); no seed, no credentials, additive |
