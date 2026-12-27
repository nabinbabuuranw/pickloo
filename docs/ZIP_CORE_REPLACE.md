# PICKLOO zip-core replace (branch `zip-core-replace`, local only)

Owner supplied a core-only zip (`pickloo-core`: Prisma schema, order
service, admin dashboard/orders/products/zones/coupons/tickets/
launch-readiness, Resend email, provinces) and said "replace with zip".
The zip has no storefront, so the live storefront/design/photos/
customer/cart/checkout UI/animations are preserved. Its behaviour was
adopted on the existing `pg` layer instead of copying files in.

## Why not Prisma

The live DB already has a working schema (orders, products, coupons,
support, staff RBAC, deliveries, finance…) created by the idempotent
bootstrap in `src/lib/server/db.ts` + `migrations/`. The zip's Prisma
schema defines a second, overlapping set of tables (`Order`,
`ProductVariant`, `AdminUser`, `Ticket`…). Adopting it would create two
sources of truth, need a data migration of live orders/products, a new
dependency + generated client, and risk breaking the working shop.
Instead every missing zip feature was implemented against the existing
tables, additive schema only. No destructive migration, no prod DB/env
access during this work, no invented zones/fees/data.

## Adopted from the zip (rebuilt on existing layer)

| Zip feature | Implementation |
| --- | --- |
| Delivery zones (district groups, fee, free threshold, active) | `delivery_zones` table (bootstrap + `migrations/0002_delivery_zones.sql`), `/admin/zones` CRUD with 77-district picker, `GET /api/delivery-zones`, admin CRUD APIs (audit-logged) |
| Checkout district gate + zone fee | `createOrder` resolves DB zones: fee added server-side, free-over-threshold honoured, null fee = phone-confirmed, unserved district refused with support phone. **Divergence:** while NO zone is active, checkout keeps today's live behaviour (any district, phone-confirmed) instead of the zip's refuse-everything — activating a zone switches the gate on. Checkout UI limits the district select + previews the fee once zones are active |
| Minimum order env | `MIN_ORDER_TOTAL` (rupees, subtotal) enforced in `createOrder`, exposed via `/api/delivery-zones` |
| Provinces/districts data | `src/lib/nepal-districts.ts` (7 provinces, 77 districts, normalise/canonicalise) |
| Admin dashboard | `/admin/dashboard` real stats: orders/value today (Nepal time), waiting-to-confirm, open orders, open tickets, 7-day value chart, low/untracked stock, readiness summary, recent orders (`/api/admin/dashboard`) |
| Admin tickets | `/admin/tickets` inbox (filter/search) + `/admin/tickets/[id]` detail (thread, reply, status, priority, assign) on existing `support_tickets`/`ticket_messages` via support-desk APIs |
| Launch readiness | `/admin/launch-readiness` alias; checklist now computed server-side (`/api/admin/readiness`) incl. DB zones/fees/min-order/staff/email env |
| Order email (Resend) | Existing env-gated hook upgraded: `ORDER_NOTIFICATION_TO` accepted (legacy `ORDER_NOTIFICATION_EMAIL` still works), `ORDER_NOTIFICATION_FROM`, richer body (district/items/delivery). Ticket owner email added. Still soft-fail + honest logging |
| Guest support tickets | `POST/GET /api/support/guest` (rate-limited; check by ID + email/phone), form + lookup on `/contact`, additive `support_tickets.phone` |
| Coupons admin | UI now exposes fixed-amount type, usage/per-customer limits, start/expiry, reactivate (API already enforced them) |
| Products admin | SKU editable in UI (API already supported it) |
| Admin nav | Dashboard, Delivery Zones, Tickets links added |

## Preserved (existing, equal or richer than zip)

Storefront/design/photos/animations; cart + checkout UI; customer
account/addresses/wishlist/reviews; orders admin (status transitions,
stock restore, COD/finance sync — zip does not restock on cancel, ours
does); products admin (food facts); staff/support/inventory/delivery/
finance departments + RBAC (`ADMIN_EMAILS` bootstrap + `staff_roles`,
instead of zip `AdminUser`/`BOOTSTRAP_ADMIN_EMAIL`); coupon enforcement
in the order transaction; idempotency; track-order (ID + phone);
demo fallback when DB unconfigured.

## Not adopted, and why

- **Prisma + zip schema/seed/migrations** — second schema truth, live
  data migration risk (above). Zip seed zones/pages/products not loaded:
  no invented business data; owner creates zones in `/admin/zones`.
- **Zip order references `PL-2026-####`** — live IDs are `PKL-######`
  already issued to customers; changing format breaks tracking habits.
- **Zip refuse-all-districts until a zone is active** — would stop the
  live shop taking orders on deploy; gate applies once owner activates
  a zone (documented in `/admin/zones`).
- **Zip admin shell/motion UI** — existing design system/identity kept.
- **Coupon scope (product/category)** — not in existing schema; percent/
  fixed + limits + dates cover current need. Add later if owner wants.
- **Customer table / saved-address model from zip** — Clerk accounts +
  `addresses` already cover it.
- **Resend SDK dependency** — existing direct REST call kept.
- **Online payments** — still COD only; gateways need merchant
  credentials + sandbox verification (never simulated).

## Env (owner sets in Vercel; nothing set by this work)

```
RESEND_API_KEY=...                  # optional, enables owner email
ORDER_NOTIFICATION_TO=...           # owner inbox (or legacy ORDER_NOTIFICATION_EMAIL)
ORDER_NOTIFICATION_FROM="Pickloo Orders <orders@verified-domain>"
MIN_ORDER_TOTAL=0                   # rupees; 0/unset = no minimum
# already live: DATABASE_URL, Clerk keys, ADMIN_EMAILS, NEXT_PUBLIC_SITE_URL
```

## Deploy (owner-approved only — not done here)

1. Merge `zip-core-replace` after review; `npm test && npm run typecheck && npm run build`.
2. Backup DB (docs/BACKUP_RESTORE.md). Schema is additive and also
   bootstraps itself on first query; optionally apply
   `migrations/0002_delivery_zones.sql` with psql first.
3. Deploy to Vercel production; smoke `/`, `/shop`, `/checkout`,
   `/api/health`, `/api/delivery-zones`, admin login → Dashboard,
   Delivery Zones, Tickets, Launch Readiness.
4. Owner: create + activate delivery zone(s) with real districts/fees
   when ready (until then checkout is unchanged), set Resend env if
   wanted, place one real test order and walk it to Delivered.
