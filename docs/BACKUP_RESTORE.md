# PICKLOO — Backup & Restore Runbook

Database: Neon Postgres (via Vercel Storage, Singapore), connected to the
Vercel `pickloo` project as `DATABASE_URL`. **Status: procedure written
2026-12-27; restore drill PENDING prod access — not yet verified.**
No credentials are stored in this repo; connection strings live only in
Vercel/Neon env. Never paste `DATABASE_URL` into chat, docs, or git.

## What must be backed up

- Neon database (orders, products, customers' order data, staff roles,
  finance/support records) — the only copy of live business data.
- Vercel env var names/values (Clerk keys, ADMIN_EMAILS, DATABASE_URL,
  Resend) — values stay in Vercel/Clerk dashboards; record only names.
- This git repo (code + migrations + owner photos in `public/`).

## Backup options

### A. Neon point-in-time restore / branch (preferred)

Neon keeps WAL history for the plan's retention window (verify current
window in Neon console → Project → Settings; free-plan window is short —
owner decision if longer retention is needed).

1. Neon console → pickloo-db project → Branches → Create branch
   (from a point in time, if restoring; or from current, as a snapshot).
2. Name it with date/purpose, e.g. `backup-2026-12-27-pre-migration`.
3. Verify the branch: connect with its connection string (from Neon
   console, not chat) and run read-only checks:
   `SELECT count(*) FROM orders; SELECT count(*) FROM products;`
4. Keep the branch until the change it protects is verified live.

### B. pg_dump logical backup

```bash
# DATABASE_URL from Vercel env (owner/browser step — never in chat/git)
pg_dump "$DATABASE_URL" --no-owner --format=custom \
  --file="pickloo-$(date +%F).dump"
# Verify the dump is readable:
pg_restore --list "pickloo-$(date +%F).dump" | head
```

Store dumps outside the repo (owner drive/storage), never committed —
they contain customer PII.

## Before any schema change / migration

1. Create a Neon branch snapshot (option A) or a fresh pg_dump (B).
2. Apply the migration (see `migrations/README.md`).
3. Smoke-test: `/api/health`, `/api/products`, place/track a test order
   only with owner approval, admin login.
4. Keep the snapshot until the owner confirms the change is good.

## Restore procedure

1. **Stop writes if possible** (announce maintenance; do not delete data).
2. Create a Neon branch from the point in time *before* the incident.
3. Verify on the branch (row counts, latest order, products, staff_roles).
4. Point the app at the restored branch: update `DATABASE_URL` in Vercel
   env (owner/browser step), redeploy only with owner approval.
5. Smoke-test live (health, products, order track, admin login).
6. Keep the broken branch/database for post-mortem; do not drop it
   without owner approval.

Logical restore alternative:

```bash
pg_restore --clean --if-exists --no-owner \
  --dbname="$DATABASE_URL" pickloo-YYYY-MM-DD.dump
```

`--clean` is destructive — owner approval + fresh backup first, always.

## Drill checklist (pending — needs prod access)

- [ ] Confirm Neon PITR retention window on current plan; record here.
- [ ] Create branch from point in time; verify row counts match prod.
- [ ] pg_dump + `pg_restore --list` verification.
- [ ] Restore dump into a scratch branch; run smoke queries.
- [ ] Record drill date/result here; repeat quarterly and before
      major migrations or campaigns.

## Owner actions

- Approve any paid Neon/Vercel plan change if retention limits are too
  short for the business (cost stated first).
- Hold dashboard access (Neon/Vercel/Clerk) — restores need it.
