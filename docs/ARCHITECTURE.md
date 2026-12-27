# PICKLOO — Architecture (Phase 1)

Status: Phase 1+2 (storefront) and Phase 3-5 dashboards on a demo data
layer, built **locally only** on 2026-12-26. Nothing deployed, no
Supabase/Vercel project created, existing Zalient store untouched, no
live payments or real orders.

## Stack

- **Next.js 16 (App Router) + React 19 + TypeScript (strict)** — Server
  Components by default; client components only where interactive (cart,
  forms, shop filters, header).
- **Tailwind CSS 4** — design tokens in `src/app/globals.css` (`@theme`):
  cream `#fdf6ec`, Pickloo red `#d92323`, natural green `#14532d`,
  charcoal `#26221f`. Rounded cards, subtle shadows, `prefers-reduced-motion`
  respected, visible focus states, labelled form fields.
- **Zod 4** — all form input validated (`src/lib/validation.ts`), including
  Nepal mobile numbers (`9[78]` + 8 digits, optional `+977`).
- **Supabase (planned, not connected)** — PostgreSQL + Auth + Storage +
  Realtime. Schema draft: `supabase/migrations/0001_initial_schema.sql`.
- **Vitest** — unit tests for money, cart totals, validation.

## Money

Integer **paisa** everywhere internally (1 NPR = 100 paisa); `formatNpr()`
formats only at display. The database mirrors this (`*_paisa bigint`,
`check >= 0`, order total constraint).

## Current state (honest)

| Area | State |
|---|---|
| Storefront pages (17 routes) | Built, demo-labelled |
| Catalogue | 3 products from brief/live audit; prices "pending owner confirmation"; Beast 2000g unpublished |
| Product visuals | Original SVG jar illustration — **not** photography |
| Cart / wishlist | Local (`localStorage`), real totals in NPR |
| Checkout | Validated form → **DEMO order in local demo DB only**. No real order, no payment taken. COD selectable; eSewa/Khalti/Fonepay disabled "coming soon / setup pending" (live audit: current store is COD-only). Demo coupons validate in cart/checkout |
| Delivery charge | "To be confirmed" — no fee/threshold hardcoded (none verified) |
| Auth pages | Validated forms → honest "Supabase Auth not yet connected" state. No fake session |
| Contact / newsletter | Validated, honest not-connected states; nothing stored |
| Track-order | Looks up DEMO orders (id + phone) in local demo DB; real tracking needs Supabase |
| Customer dashboard `/account/*` | Built on demo DB: profile/addresses/wishlist/reviews/payments/notifications/support/settings, order timeline + demo invoice |
| Admin dashboard `/admin/*` | Built on demo DB: 20 routes, demo role switcher (7 roles), permission-gated UI (unit-tested), audit log of demo actions |
| Support center | Customer tickets ↔ admin inbox share demo DB; status flow + templates + internal notes; attachments validated, name-only stored |
| Policies (shipping/returns/privacy/terms) | Honest pending pages listing what owner must confirm (old site policies were placeholders) |
| Reviews | None published — no verified reviews exist; empty state shown |
| SEO | Metadata, `sitemap.ts`, `robots.ts`, Organization + Product JSON-LD (no ratings, no invented availability) |
| Migration redirects | `/products/cute-little-pickloo-250gm` → `…-250g`; the 500g/1000g old slugs already match the new ones |

Verified facts used: PICKLOO, "We make everyday food exciting.",
"Chicken pickle, done right.", small-batch handcrafted chicken pickle,
Inaruwa-1 Sunsari Nepal, +977 9716311232, iconiquepickloo@gmail.com,
Instagram/TikTok @pickloo.np, category "Pickloo Family".
NOT published (unverified mockup/placeholder claims): ratings/reviews,
24/7 support, free delivery over Rs. 1,500, 10% off, Christmas sale,
"three friends" story, ingredients/allergens/expiry, stock levels.

## Planned architecture (Phases 3–6)

- **Route groups**: `(storefront)` (current pages), `account/` (customer
  dashboard), `admin/` (fully separate, permission-checked server-side on
  every action; roles: admin, manager, order/support/inventory/finance staff).
- **Supabase**: new separate project (Singapore recommended; do NOT reuse the
  stopped marketplace project). RLS on every table; customers see only their
  own rows; staff/admin via server-side service role + permission checks;
  public registration can never create an admin. Storage for product images
  and support attachments; Realtime for support inbox.
- **Orders/payments**: order created server-side with server-calculated
  totals; gateway callbacks verified server-side, idempotent via unique
  transaction ref + `payment_events` log; frontend success redirects never
  trusted. COD gets its own collection/reconciliation flow. Sandbox first;
  no live gateway without owner merchant credentials + approval.
- **Environments**: local dev → staging (separate Supabase project + Vercel
  preview) → production only after explicit owner approval. Demo/seed data
  labelled, never mixed with real orders.

## Security notes

- Secrets only in env vars (`.env.example` lists names); service-role key
  server-only, never `NEXT_PUBLIC_`.
- Zod validation on every form now; same schemas reused server-side later.
- Rate limiting, CSRF, upload validation, audit logs: Phase 4/7, schema
  already carries `audit_logs`.
