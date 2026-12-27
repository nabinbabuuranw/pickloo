# PICKLOO — E-commerce Platform

Production-intent replacement for https://pickloo.zalient.shop/ .
**Phase 1+2 storefront and Phase 3-5 demo dashboards built locally only (2026-12-26). Not deployed. Orders not live.**

PICKLOO — *We make everyday food exciting.* Small-batch handcrafted chicken
pickle, Inaruwa-1, Sunsari, Nepal · +977 9716311232 · iconiquepickloo@gmail.com

> ⚠️ Demo catalogue: prices pending owner confirmation. Supabase is **not**
> connected: customer/admin dashboards run on a clearly-labelled local demo
> database (`src/lib/demo-db/`, localStorage, "Demo Customer", `DEMO-` order
> ids). Checkout creates a **demo order in your browser only** — no real
> order is placed, no payment is taken, nothing leaves the device.

## Quick start

Requirements: Node 24, npm 10 (verified 2026-12-26).

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck  # tsc --noEmit (strict)
npm test           # vitest unit tests
npm run build      # production build (local verification only)
npm start          # serve the production build locally
```

No environment variables are required for the current demo storefront.
Copy `.env.example` to `.env.local` when connecting services (names only in
the example; never commit real values).

## What's built (Phase 1 + 2 storefront)

- **Storefront**: `/`, `/shop`, `/categories`, `/products/[slug]`, `/search`,
  `/cart`, `/checkout`, `/payment/success`, `/payment/failed`, `/about`,
  `/contact`, `/faq`, `/track-order`, `/shipping`, `/returns`, `/privacy`,
  `/terms` — responsive, accessible labels/focus, reduced-motion support.
- **Auth UI**: `/login`, `/register`, `/forgot-password`, `/reset-password`,
  `/verify-email` — validated (incl. Nepal mobile), password visibility,
  honest not-connected submit state.
- **Catalogue (demo)**: Cute Little Pickloo 250g Rs. 475/600, Lovely Medium
  500g Rs. 950/1,200, Hot Large 1000g Rs. 1,800/2,400. Money as integer
  paisa. Search/filter/sort/price-range, quantity, local wishlist,
  add-to-cart, buy-now, related products, share (Web Share/clipboard).
  Stock shown as "availability to confirm". Beast 2000g intentionally
  unpublished. Product visuals are an original SVG illustration, not photos.
- **Cart**: local persistence, NPR totals, savings vs. original price.
- **Checkout**: Zod-validated Nepal address form; Cash on Delivery selectable
  (current live method); eSewa/Khalti/Fonepay shown disabled as
  "coming soon / setup pending"; delivery charge "to be confirmed";
  demo coupon validation (seed `DEMO10`); submit creates a labelled
  **DEMO order** in the local demo DB — **no real order, no payment**.
- **SEO**: metadata, sitemap, robots, Organization/Product structured data
  (no ratings — none verified).
- **Migration redirect**: `/products/cute-little-pickloo-250gm` →
  `/products/cute-little-pickloo-250g` (old 500g/1000g slugs already match).
- **Phase 1 artifacts**: `docs/ARCHITECTURE.md`,
  `supabase/migrations/0001_initial_schema.sql` (draft, **not applied**),
  `.env.example`.

## What's built (Phase 3-5, demo data layer)

Every dashboard page shows **"Demo data — Supabase not yet connected"**.
Demo role switcher: customer / admin / manager / order / support /
inventory / finance, with permission checks in UI logic (unit-tested).
Real enforcement will be Supabase RLS + server checks — never browser-only.

- **Customer** `/account` + profile, orders, orders/[id] (timeline +
  print-friendly demo invoice), addresses (CRUD/default), wishlist,
  reviews (pending moderation, never published), payments, notifications
  (mark-read), support (ticket create/reply, attachment type/size validated,
  name-only stored), settings toggles.
- **Admin** `/admin/login` (honest not-connected + demo enter), overview
  (demo KPIs, low-stock, CSS sales chart), products (CRUD/publish, paisa),
  categories, inventory (adjust + log), orders (filter/detail/status/cancel/
  internal notes), customers, payments (COD collected), refunds, coupons
  (validate in cart/checkout), promotions, reviews (moderate), delivery
  zones (fees empty/pending owner — none invented), support inbox
  (assign/priority/status flow Open→Assigned→In Progress→Waiting→
  Resolved→Closed, internal notes, templates), staff + permission matrix,
  reports (demo aggregates + CSV export), analytics, content/site settings,
  notifications, settings checklist, audit logs (demo actions logged).
- **Shared demo DB**: customer ticket ↔ admin inbox and checkout demo order
  ↔ customer orders/admin orders/track-order all read/write the same
  localStorage repository. "Reset demo data" restores seed.
- **Pure logic ready to move server-side**: order totals, coupon validation,
  ticket transitions, permissions, report aggregates (`src/lib/demo-db/`).

## Supabase setup needed (Phase 3, owner approval required)

1. Create a **new, separate** Supabase project (Singapore region recommended;
   do not reuse other projects). Owner account/credentials stay with owner.
2. Apply `supabase/migrations/0001_initial_schema.sql` (review first).
3. Enable Auth (email/password; optional Google), email verification,
   password-reset emails; configure redirect URLs.
4. Create Storage buckets: `product-images` (public read), 
   `support-attachments` (private, signed URLs).
5. Put `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and the
   server-only `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` / hosting env.
6. Seed catalogue from owner-confirmed prices/stock; create the first admin
   via `staff_assignments` manually (never via public registration).

Payment gateways (Phase 6) additionally need owner merchant accounts +
sandbox credentials for eSewa/Khalti/Fonepay.

## Phase status

| Phase | Scope | Status |
|---|---|---|
| 0 | Audit | Done (live audit 2026-12-26) |
| 1 | Architecture, schema, design system | Done (local) |
| 2 | Auth UI + storefront | Done (local, demo-labelled) |
| 3 | Customer dashboard + cart/checkout (COD) | Demo built locally; real data needs Supabase |
| 4 | Admin dashboard | Demo built locally (role switcher, permission-gated) |
| 5 | Support center | Demo built locally (shared demo DB) |
| 6 | Payment gateways (sandbox) + delivery | Pending — needs merchant accounts |
| 7 | Testing/security/perf hardening | Pending |
| 8 | Staging acceptance | Pending |
| 9 | Production migration | Only after explicit owner approval |

## Owner decisions needed

1. Confirm prices/stock for 250g/500g/1000g; publish Beast 2000g or not, price?
2. Delivery areas, fee per zone, free-delivery threshold, delivery times.
3. Payments at launch: COD only first, or gateways too? Merchant accounts?
4. Real assets: logo file, product photos, brand story text/photo.
5. Policy texts: shipping/returns/refund/privacy/terms (old site = placeholders).
6. Domain choice; Zalient account export (customers/orders) if any.
7. Supabase project creation (account/region) + Vercel project.
8. Support operation: who answers, hours, WhatsApp number.
9. Verified ingredients/allergens/expiry/storage/nutrition labelling text.
10. Any verified reviews to migrate, or start at zero (current assumption).

## Hard rules

No invented products/prices/stock/reviews/policies. No deploy, DNS change or
production modification without explicit owner approval. No admin via public
registration. Customers see only their own data. Every payment verified
server-side. Tests reported only as actually run.
