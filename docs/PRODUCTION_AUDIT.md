# PICKLOO — Production Audit & Go-Live Plan

Date: 2026-12-27. Owner brief: "Demo remove garera full working banau" +
"COMPLETE REAL PRODUCTION E-COMMERCE BUILD — zero demo".

## Phase 0 audit — state before this build

- Storefront (home/shop/product/cart) was real-looking with owner brand
  assets; customer-facing demo wording already removed.
- Checkout/track/account/admin ran on a localStorage **demo database**
  (seed orders DEMO-1001…, demo coupon, demo roles). No server orders.
- Clerk register/login code integrated, env-guarded; keys being added to
  Vercel separately. `/account/*` protected when Clerk configured.
- Supabase project exists but access blocked (GitHub login pending) —
  decision: **do not depend on Supabase**. Postgres via Neon (Vercel
  Storage) + `DATABASE_URL` instead.
- Payments: Cash on Delivery only in the real store. eSewa/Khalti/Fonepay
  not connected (no merchant credentials) — shown as coming soon, never
  simulated.

## Architecture chosen

- **Next.js 16 App Router**, server API routes under `src/app/api/*`.
- **Postgres** via `pg` (`src/lib/server/db.ts`): lazy pool, idempotent
  schema bootstrap (`CREATE TABLE IF NOT EXISTS`) + catalogue seed on
  first query. No migration step needed to provision.
- **Env-guarded dual mode**: `DATABASE_URL` set → real flows everywhere;
  absent → clearly-labelled demo fallback (APIs return 503
  `DB_NOT_CONFIGURED`, pages check `/api/health`). Build/tests pass with
  no env. The preview can never fake a real order.
- **Auth**: Clerk. Customer APIs require a Clerk session; admin APIs
  require Clerk session **and** email in `ADMIN_EMAILS` allowlist
  (unset allowlist = admin API closed with 403, never open).
- **Money**: integer paisa everywhere. Server re-prices every order from
  the DB catalogue — client prices are never trusted.
- **Delivery**: no invented fee. `delivery_paisa = 0`, charge confirmed
  by phone, until owner sets areas/fee in Admin → Delivery.
- **Stock**: `products.stock` NULL = unknown (seeded NULL). Checkout
  validates + decrements atomically (`SELECT … FOR UPDATE`) only when
  stock is set; oversell prevented. Order creation is idempotent
  (`idempotency_key` unique) so retries never duplicate.
- **Rate limiting**: per-instance in-memory limiter on order (10/10min),
  track (30/10min), contact/newsletter/reviews (5/10min) per IP.
  Limitation: resets per instance/redeploy; move to shared store at scale.
- **Audit log**: admin mutations (products/categories/coupons/delivery/
  reviews/tickets/order status) recorded in `audit_logs`.
- **Validation**: zod on every API input; safe error messages; no secrets
  client-side (`DATABASE_URL`, `CLERK_SECRET_KEY` server-only).

## Database tables

`orders`, `order_items`, `order_status_history`, `addresses`,
`support_tickets`, `newsletter_subscribers`, `contact_messages`,
`categories`, `products`, `coupons`, `delivery_settings`, `reviews`,
`audit_logs`. Seeded: 1 category, 3 real products (250/500/1000gm,
NPR 475/950/1,800, compare-at 600/1,200/2,400, stock NULL), coupon
DEMO10 (10%, min NPR 500), delivery settings (fee NULL).

## What works in DB-configured mode

- Storefront catalogue from DB (home/shop/categories/product page);
  product JSON-LD with real price, availability only when stock is set.
- Real COD checkout → `PKL-XXXXXX` order in Postgres; guest or
  Clerk-signed-in (order linked to `clerk_user_id`).
- Track order by ID + phone. Account: orders/detail (cancel/return),
  addresses CRUD, Clerk profile, reviews submit (moderated), support
  tickets + replies, payments (COD per order), overview stats.
- Admin (allowlist only): dashboard stats from real aggregates, orders
  list + enforced 11-status transitions, product CRUD/archive +
  price/stock editing, categories, coupons, delivery settings, reviews
  moderation, support/contact/newsletter inbox, customers (from orders),
  audit logs.
- Contact + newsletter persist to DB.

## Still pending / not wired (honest list)

- Admin banners/content/pages/promotions/payments/refunds/returns/staff/
  roles/settings/notifications: show an honest "not connected yet" panel
  in DB mode (no demo data presented as real). Refunds/returns are driven
  through order statuses for now.
- Account notifications/settings: same honest panel in DB mode.
- Image upload: admin product form takes an image URL/path; no storage
  upload route yet (existing owner photos in `public/images/pickloo/`).
- Coupon usage/per-customer limits exist in schema/admin but are not yet
  enforced at checkout (percent/fixed, min subtotal, active window are).
- Delivery fee setting exists; checkout total still excludes delivery
  (confirmed by phone) until owner confirms fee policy.
- Email/SMS notifications: none sent yet (order confirmation is on-screen
  + phone call). Needs a provider decision.
- Online payments: eSewa/Khalti/Fonepay/ConnectIPS architecture pending
  merchant credentials + sandbox verification. Never simulated.

## Demo-code search (2026-12-27)

`demo` ≈ 698 lines / 59 files; `mock` 0; `dummy` 0; `fake` 5 (all
"no fake …" honesty comments); `placeholder` 38 (HTML input placeholders).
Remaining `demo` occurrences are justified:
1. `src/lib/demo-db/` + demo page components — the labelled fallback used
   only when `DATABASE_URL`/Clerk are not configured.
2. Coupon code `DEMO10` — existing live coupon, kept working, labelled
   just "Coupon" in UI; rename in Admin → Coupons when owner decides.
3. Internal names (`DemoOrder`, `useDemo`) — not customer-visible.

In DB-configured mode no demo data or demo wording is shown on
storefront/account/admin core flows.

## Environment variables

| Var | Purpose | Where |
|---|---|---|
| `DATABASE_URL` | Neon Postgres connection | Vercel Storage → Neon, auto-set |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk UI | Clerk dashboard → API Keys |
| `CLERK_SECRET_KEY` | Clerk server auth | Clerk dashboard → API Keys |
| `ADMIN_EMAILS` | Admin allowlist (comma-separated) | Owner sets in Vercel env |
| `NEXT_PUBLIC_SITE_URL` | Canonical/sitemap | `https://pickloo.vercel.app` |

## Provisioning / go-live checklist

1. Vercel → pickloo project → Storage → create Neon Postgres
   (`DATABASE_URL` appears in env automatically).
2. Confirm Clerk keys in Vercel env (in flight via browser task).
3. Set `ADMIN_EMAILS` to the owner's Clerk sign-in email(s).
4. Redeploy; schema + seed bootstrap on first API hit.
5. Smoke test: place a real test COD order → check Admin → Orders,
   advance status, track by ID + phone, cancel/return paths, account
   orders after Clerk sign-in, admin access denied for non-allowlisted
   account.
6. Owner confirmations before public launch:
   - Final prices (475/950/1,800 seeded as editable values)
   - Stock counts per jar (or leave unknown)
   - Delivery areas + fee (Admin → Delivery) and delivery times
   - Policies: shipping/returns/privacy/terms final text
   - Coupon DEMO10: keep, rename, or deactivate
   - Payment gateway merchant credentials if online payment wanted
   - Custom domain decision

## Backup / rollback

- Neon provides point-in-time restore on paid plans; on free tier,
  export regularly (`pg_dump "$DATABASE_URL"`) before schema changes.
- Schema changes are additive `IF NOT EXISTS` / `ADD COLUMN IF NOT
  EXISTS`; rollback = redeploy previous commit (demo fallback returns if
  `DATABASE_URL` is removed — orders in DB are untouched).
- Catalogue seed uses `ON CONFLICT DO NOTHING`: admin edits are never
  overwritten by redeploys.

## Role dashboards phase (2026-12-27, owner-approved, local — deploy pending approval)

- **RBAC**: `staff_roles` (email PK, Clerk id linked on first sign-in, role
  super_admin/staff/support/inventory/delivery/finance, department,
  active flag). `ADMIN_EMAILS` bootstraps super_admin. Permission matrix in
  `src/lib/roles.ts` (unit-tested); every department API gated server-side
  via `requireModule()` — customers get 403, staff only their module,
  super_admin all. Admin APIs now accept staff_roles super_admin too.
  Department routes require Clerk sign-in (proxy) when Clerk configured.
- **Dashboards** (real DB data; truthful not-configured state without DB):
  `/staff` (claim/process assigned orders, counts, work history,
  notifications), `/support` (tickets, reply via `ticket_messages`,
  status/priority/assign), `/inventory` (stock in/out with
  `stock_movements`, low-stock alerts, SKU, CSV export), `/delivery`
  (assign, status sync with order, failed-delivery reason, history),
  `/finance` (COD reconciliation → `payments`, `refunds`, `expenses` CRUD,
  revenue/net summary, orders+expenses CSV). Admin → Staff/Roles manages
  staff by email with audit logs. Account notifications are real.
- **Order lifecycle additions**: stock restoration on cancel/return (only
  what was deducted, movement logged), delivery record sync, COD payment
  record on delivery, in-app customer notification on every status change,
  customer cancel/return creates a support ticket.
- **New tables**: staff_roles, stock_movements, deliveries, payments,
  refunds, expenses, ticket_messages, notifications (+ products.sku,
  support_tickets.assigned_to, orders.assigned_staff_email,
  order_items.stock_deducted/restored). All additive/idempotent bootstrap.
- **Tests**: 71/71 (RBAC matrix, stock math, delivery sync, finance/CSV).
- **Still pending**: realtime live chat (ticket replies are async),
  email/SMS notification provider, image-upload storage, online payment
  gateway credentials, supplier/purchase records, coupon usage-limit
  enforcement at checkout. Deploy requires separate owner approval;
  smoke test after deploy: assign a staff role, sign in as staff/support/
  inventory/delivery/finance, verify module isolation + a delivery flow.
