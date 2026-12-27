# PICKLOO — Project Audit (2026-12-27)

Audited from actual code at commit `1ac89cd` + Phase 4 changes, per the
production master prompt. Companion docs: `EXISTING_FEATURES.md`,
`DATABASE_AUDIT.md`, `IMPLEMENTATION_PLAN.md`. Earlier audits:
`~/workspace/goals/pickloo-e-commerce-platform/files/`.

## Identity (verified, preserved)

- PICKLOO, chicken pickle, Inaruwa-1, Sunsari, Nepal; +977 9716311232;
  iconiquepickloo@gmail.com; Instagram/TikTok `@pickloo.np`.
- Original store: https://pickloo.zalient.shop/ (untouched).
  Current deployment: https://pickloo.vercel.app/ (Vercel project `pickloo`,
  team Nabin's projects; demo-labelled build, Phases 1–3 transformation live).
- Exactly 3 verified products (live-audit prices, owner confirmation still
  required before launch): Cute Little 250g Rs.475/600, Lovely Medium 500g
  Rs.950/1,200, Hot Large 1000g Rs.1,800/2,400. Beast 2000g is FAQ-only on
  the old store and stays unpublished. COD is the only real payment method
  found on the original store.

## Stack & architecture (inspected)

| Area | Finding |
|---|---|
| Framework | Next.js 16.5.3 App Router, React 19.3.1, TypeScript strict, Tailwind CSS 4.3.5, Zod 4.6.7, Vitest 5.1.2. No other runtime deps. |
| Routes | 57 `page.tsx` files (62 build routes incl. sitemap/robots/404): storefront, `/account/*` (11), `/admin/*` (21), auth UI, policies. |
| API routes | **None.** No `src/app/api`, no server actions, no `fetch` to any backend in `src/`. |
| Data layer | `src/lib/demo-db/index.ts` — typed localStorage repository (`pickloo-demo-db-v1`) mirroring the schema draft; seed is explicitly demo (Demo Customer, `DEMO-` ids, `example.invalid`). Cart/wishlist/recently-viewed also localStorage. |
| Catalogue | Hardcoded 3 products in `src/lib/products.ts`; admin product edits do **not** feed the storefront until Supabase is wired (stated in UI). |
| Auth | UI only (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/admin/login`): validated forms that honestly state auth is not connected. No session, no fake login. Clerk dev app "Pickloo" created (Email+Password + Google OAuth); integration pending keys. |
| Database | Supabase project `pickloo` created (Singapore, free); schema draft **not applied**, buckets not created, sign-in blocked on owner's GitHub `npnabin530` secure-card login. See `DATABASE_AUDIT.md`. |
| Payments | COD selectable in demo checkout; eSewa/Khalti/Fonepay disabled "setup pending" and rejected by checkout schema. No merchant credentials, no gateway code. ConnectIPS not started. |
| Env vars | `.env.example` names only: `NEXT_PUBLIC_SITE_URL`, Supabase URL/anon/service-role, eSewa/Khalti/Fonepay keys. No Clerk vars yet. Only `NEXT_PUBLIC_SITE_URL` is read in code (`src/lib/site.ts`); it is unset on Vercel, so canonical/sitemap may fall back to localhost. No secrets in repo (grep-checked in earlier phases). |
| Design | Ivory `#faf7f0` / charcoal / gold tokens in `globals.css`; 8-item nav; search suggestions; Quick View; product zoom/lightbox; reduced-motion respected. Placeholder SVG jar illustration, labelled "photo pending" — no real logo/photos yet. |
| SEO | Metadata/Open Graph, `sitemap.ts`, `robots.ts`, Organization + Product + BreadcrumbList JSON-LD (no ratings, no invented availability). Old-slug redirect for 250g. |
| Tests | Vitest unit tests: money, cart, validation, demo-db (permissions, coupons/totals, order flow, ticket + order transitions, inventory/reports). No integration/E2E tests yet. Typecheck + production build gate each phase. |

## Honest status summary

Real today: storefront browsing/search/filters, cart maths (integer paisa),
checkout form validation (incl. Nepal mobiles), demo order lifecycle with
the 11 master-prompt statuses, demo dashboards/support on local data.

**Demo-labelled, not production:** every account/admin page, checkout order
creation, prices ("pending owner confirmation"), stock, delivery charge
("to be confirmed"), newsletter/contact (validated, nothing stored),
policies (pending-owner-confirmation pages), reviews (empty state).

**Demo labels stay until the real backend is connected and verified.**
Removing them earlier would present demo data as a real store — exactly the
fake-production outcome the master prompt forbids. The removal gate is
defined in `IMPLEMENTATION_PLAN.md`.

## Risks / gaps found

1. No server side at all: prices, coupons, stock and order creation are
   client-side; nothing persists across devices; admin "permissions" are
   UI-logic only (role switcher) — acceptable only while demo-labelled.
2. Auth provider changed Supabase Auth → Clerk; schema draft still assumes
   `auth.users`/`auth.uid()` (see `DATABASE_AUDIT.md`).
3. Unconfirmed business data: prices/stock, delivery areas/fees, policies,
   ingredients/allergens/expiry/storage, logo/photos, support hours,
   Beast 2000g availability. Mockup claims (4.8 ratings, 24/7, free
   delivery over Rs.1,500, 10% off, "three friends") remain unverified and
   unpublished.
4. `NEXT_PUBLIC_SITE_URL` unset on Vercel (canonical/sitemap fallback).
5. No rate limiting/CSRF/upload handling yet — they arrive with server
   routes; current forms store nothing server-side.
6. Visual/device QA is screenshot spot-checks only; no E2E coverage.
