# PICKLOO — Phase 0 Audit Report (2026-12-27)

Audit-only. No code, deploy, env, or database changes were made. Companion docs:
EXISTING_FEATURES.md, DATABASE_AUDIT.md, SECURITY_AUDIT.md, ROUTE_INVENTORY.md,
IMPLEMENTATION_PLAN.md, RISK_REGISTER.md (same folder). Older docs
(PROJECT_AUDIT, PRODUCTION_AUDIT, ARCHITECTURE, DESIGN_SYSTEM, BRAND_IDENTITY)
remain as history; where they conflict with this set, this set is newer.

## Snapshot verified this audit

- Repo HEAD `82d5041` (Clerk invalid-secret 500 guard), working tree clean before docs.
- Stack: Next.js 16.5.3, React 19.3.1, TypeScript ^5.7, Tailwind CSS 4.3.5,
  @clerk/nextjs ^7.15.3, pg ^8.23.1, zod 4.6.7, Vitest 5.1.2. Node types ^24.
- Hosting: Vercel (pickloo.vercel.app). Database: Neon Postgres via Vercel
  Storage (Singapore). Auth: Clerk (Development instance keys — see risks).
- `npm test`: **73/73 passed** (7 files). `npm run typecheck`: clean.
  `npm run build`: succeeds without env (67 pages, 35 API route files).
- Live checks (anonymous curl, 2026-12-27 ~17:15 NPT):
  - `/`, `/shop`, `/login`, `/sitemap.xml`, `/robots.txt` → 200.
  - `/api/health` → `{"dbConfigured":true,"clerkConfigured":true}`.
  - `/api/products` → 3 DB products (250g Rs.475 / 500g Rs.950 / 1000g Rs.1,800,
    stock `null`).
  - `/admin`, `/staff`, `/account` → 307 redirect to `/login`.
  - Department/admin/account APIs unauthenticated → 401 (no data leaked).
  - Order track for test order PKL-123386 returns the order (still exists,
    not yet cancelled — owner action pending).
- **Login not verified end-to-end in this audit.** A Clerk secret-key mismatch
  caused signed-in 500s earlier today; commit 82d5041 made the storefront
  fail-safe, and a key re-copy was in progress in the browser at audit time.
  Whether a real signed-in session now works is **unverified**.

## What already works (real, not demo)

Storefront (home/shop/categories/collections/search/product pages with real
brand photos, 4:3 landscape product images), cart, COD checkout with
server-side re-pricing from DB, integer-paisa money, idempotency key, coupon
validation against DB, order tracking (ID + phone), contact/newsletter/support
ticket intake, reviews (moderated, pending by default), Clerk register/login
UI, customer account (orders/addresses/notifications/support), admin
(products/categories/coupons/delivery settings/reviews/inbox/customers/audit
logs/orders/staff-roles), and five RBAC department dashboards
(/staff /support /inventory /delivery /finance) with stock movements,
delivery assignment/status sync, COD collection, refunds, expenses, CSV export,
in-app notifications, audit logging. Demo fallback exists only when
DATABASE_URL is absent and is labelled as demo in that state.

## Top findings / gaps

1. **Clerk keys**: Development-instance keys in production; secret-key mismatch
   incident today. Production Clerk instance + correct keys = Phase 1 blocker
   for trustworthy login. (High)
2. **SEO site URL bug (verified live)**: `NEXT_PUBLIC_SITE_URL` is unset in
   production, so sitemap.xml and robots.txt publish `http://localhost:3000`
   URLs and canonical/OG base is wrong. One env var + redeploy fixes it. (High, trivial)
3. **Business data unconfirmed**: prices seeded but not owner-confirmed final;
   stock NULL for all products; delivery fee NULL ("confirmed by phone");
   delivery areas empty; policy texts not owner-approved. (High for launch)
4. **Payments**: COD only. eSewa/Khalti/Fonepay shown disabled pending merchant
   credentials; env names exist in .env.example, no gateway code. (Medium)
5. **No email/SMS notifications** (in-app only), **no realtime chat** (async
   ticket replies), **no image-upload storage** (URL/path field only). (Medium)
6. **Coupon usage limits stored but not enforced** at checkout
   (usage_limit/per_customer_limit columns exist; pricing does not check them). (Medium)
7. **Schema management**: lazy idempotent bootstrap in code, no migration
   history/versioning, no backup/restore runbook verified. Supabase project +
   `supabase/migrations/0001_initial_schema.sql` are unused leftovers. (Medium)
8. **Security headers**: only Vercel-default HSTS observed live; no CSP /
   X-Frame-Options / Referrer-Policy configured in next.config. Rate limiting
   is per-instance in-memory. (Medium)
9. **Tests**: 73 unit tests (money/cart/validation/pricing/roles/demo-db/
   clerk-keys). No API integration tests, no E2E, no visual/responsive QA
   screenshots at 360–1440px. (Medium)
10. **Admin leftovers**: 9 admin pages render "not wired" in real mode
    (banners, content, notifications, pages, payments, promotions, refunds,
    returns, settings) — honest placeholders, not fake data. Demo-mode code
    paths remain throughout admin/account (only reachable without DB). (Low)

## Recommendation

Approve Phase 1 = "Production hardening & launch readiness" (see
IMPLEMENTATION_PLAN.md): fix Clerk production keys + site URL, confirm
prices/stock/delivery/policies, cancel test order, security headers, coupon
limit enforcement, migration/backup discipline, E2E smoke tests. No redesign,
no new features, no data loss. Each later phase needs its own approval;
deploy always needs separate explicit approval.
