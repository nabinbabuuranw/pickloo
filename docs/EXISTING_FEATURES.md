# PICKLOO — Existing Features (Phase 0 audit, 2026-12-27)

Status: **Real** = production behaviour today · **Partial** = works with stated
limits · **Placeholder** = honest not-wired state · **Missing** = not built ·
**Unverified** = not proven in this audit.

## Storefront
- Real: home (hero, story with founders photo, collections), shop with
  filters/sort/search suggestions, categories, best-sellers, new-arrivals,
  offers, search, product detail (gallery, packshot-first, tabs, reviews,
  recently viewed, quick view), about/contact/faq/shipping/returns/privacy/terms.
- Real: only 3 products exist (250g/500g/1000g chicken pickle). No invented
  products, ratings, or reviews. Beast 2000g is FAQ-only/unpublished.
- Real: cart (local state), coupon entry, wishlist UI.
- Partial: prices are seeded values (475/950/1,800) not owner-confirmed final;
  stock unknown (NULL) so no stock promises are shown.

## Commerce
- Real: COD checkout → DB order `PKL-XXXXXX`, server re-prices from DB
  (client prices never trusted), integer paisa, idempotency key prevents
  duplicate orders, atomic stock decrement only when stock is set, stock
  restore on cancel/return, order status history, sign-in after order details before order creation (inline Clerk step, resume auto-submit; ALLOW_GUEST_CHECKOUT=true emergency guest mode), checkout funnel card on admin dashboard.
- Real: order tracking by ID + phone (rate-limited), account order history,
  cancel request flow.
- Partial: delivery fee is 0 in totals with "confirmed by phone" until owner
  sets fee/areas. Coupon percent/min-subtotal/expiry enforced; usage limits
  NOT enforced.
- Missing: online payments (eSewa/Khalti/Fonepay disabled pending merchant
  credentials — never simulated), payment success/failure pages exist as UI only.

## Auth & accounts
- Partial/Unverified: Clerk register/login (email+password, Google), branded
  UI, /account protected. Development keys; secret-key mismatch incident
  2026-12-27 fixed fail-safe in code, key re-copy in progress; real signed-in
  session unverified at audit time.
- Real: account orders/addresses/notifications/support tickets/reviews;
  profile/settings/payments pages partially not-wired in real mode.

## Admin (super_admin)
- Real: dashboard stats, orders (status workflow), products/categories/
  coupons CRUD, delivery settings, reviews moderation, support inbox,
  customers (derived from orders), audit logs, staff/roles assignment.
- Placeholder (real mode): banners, content, notifications, pages, payments,
  promotions, refunds, returns, settings render honest not-wired pages.
- Demo fallback (only when DB unconfigured): full demo admin on local data,
  labelled demo. Not reachable on live site while DB is configured.

## Department dashboards (RBAC)
- Real (code + unauthenticated-denial verified live; signed-in use unverified):
  /staff (claim/process assigned orders, activity), /support (ticket queue,
  reply, priority, assign; customer sees replies in account), /inventory
  (stock in/out, movements ledger, low-stock ≤10, SKU, CSV), /delivery
  (assign rider, status sync with order, failed reason), /finance
  (COD reconciliation, refunds capped at order total, expenses CRUD, CSV;
  finance + super_admin only).
- Roles: super_admin (ADMIN_EMAILS bootstrap or staff_roles row), staff,
  support, inventory, delivery, finance. Customers get no department access.

## Support & notifications
- Real: contact form, newsletter signup, support tickets with threaded
  replies, in-app notifications on order status change.
- Missing: realtime live chat, email/SMS/push notifications.

## SEO / performance / accessibility
- Partial: per-page metadata on main pages, OG tags + generated OG image,
  Organization + Product + Breadcrumb JSON-LD, sitemap.xml + robots.txt exist
  BUT publish localhost URLs (NEXT_PUBLIC_SITE_URL unset live — verified).
- Real: next/image everywhere (no raw img tags found), static prerender for
  most pages, product pages SSG. Public images total 2.3 MB; largest ~363 KB
  (deployment copies were web-optimized; repo originals unchanged).
- Partial: aria-labels present across header/gallery/dashboards; decorative
  alt="" only on logo/thumbnail contexts. No formal a11y audit, no
  screenshot QA at 360/390/768/1024/1440 yet — unverified.

## Tests
- 73 unit tests passing: money (7), cart (7), validation (7), server pricing
  (10), roles/RBAC math (13), demo-db (27), clerk key format (2).
- Missing: API integration tests, E2E checkout/auth tests, load tests.
