# PICKLOO — Implementation Plan (Phase 0 output, 2026-12-27)

Phase 0 (this audit) is complete. Everything below is a PROPOSAL. No phase
starts without owner approval; every deploy needs separate explicit approval;
no destructive DB change, product/customer deletion, or live payment/shipping
change without explicit approval. Working code and data are preserved;
changes are additive/backward-compatible unless owner approves otherwise.

## Phase 1 — Production hardening & launch readiness (APPROVED 2026-12-27, implemented locally, NOT deployed)

Status (local, tests 87/87, typecheck/build pass, local smoke pass;
live smoke still fails the 6 pre-deploy items — headers/siteUrl/sitemap —
until owner approves deploy):
- DONE locally: site-URL fallback (never localhost in prod), security
  headers (CSP report-only until signed-in verification), coupon
  total/per-customer limit enforcement + coupon_usage, DEMO10 seed/
  placeholder removed (live DB row must be deactivated in admin —
  flagged on /admin/launch), delivery-zones config (empty/pending,
  phone-confirmed checkout), product food-info fields (render only
  filled), was-price/save badges removed, shopper placeholders removed,
  real short policy pages, og:image product photo + canonical, hero
  clamp, pluralization/touch text/quick-view badge, /shop?q=, stock=0
  blocks ordering (UI+server), lazy header Clerk UI, /admin/launch
  readiness screen, /admin/login + admin redirects, orders CSV export,
  owner new-order notification hook (Resend env-gated + in-app),
  migrations/ baseline + README, docs/BACKUP_RESTORE.md runbook,
  scripts/smoke.mjs.
- PENDING owner/browser: Clerk production keys + signed-in verification
  (key re-copy in progress), deploy approval, cancel test order
  PKL-123386, deactivate live DEMO10 row, confirm prices/stock/delivery
  zones+fees/threshold/dispatch, ingredients/allergens/shelf-life/
  storage/licence, support hours, policy approval, Resend/WhatsApp
  provider, backup/restore drill (prod access), screenshot QA
  (no headless browser available locally — CSS clamp math tested).
- Business data unchanged: prices/stock/delivery untouched.

Original Phase 1 proposal:
Goal: trustworthy login, correct SEO, confirmed business data, safe launch.
1. Clerk: finish correct key copy, create production instance, swap keys in
   Vercel env (browser-to-browser, owner account steps), verify signed-in
   customer + admin + one staff role end-to-end.
2. Set NEXT_PUBLIC_SITE_URL to the live domain; verify sitemap/robots/OG.
3. Owner confirms: final prices, stock counts, delivery areas/fees/timeline,
   policy texts, DEMO10 keep/rename, WhatsApp number. Enter via admin.
4. Cancel test order PKL-123386; verify stats/finance clean.
5. Security headers (CSP/frame/referrer/permissions), generic 500 messages,
   CSV formula-injection guard.
6. Enforce coupon usage/per-customer limits transactionally + tests.
7. DB: verify Neon backup/PITR, restore drill to a branch, runbook;
   introduce versioned migration files (bootstrap stays as safety net);
   add missing indexes.
8. E2E smoke suite (home→cart→COD order→track; login→account; admin login→
   orders; staff role denial/allow) + screenshot QA 360/390/768/1024/1440.
Exit criteria: signed-in flows verified live, sitemap correct, confirmed
data entered, tests green, owner sign-off. Deploy only on approval.

## Phase 2 — Operations completeness (proposed)
1. Email notifications (order placed/status/support reply) via owner-chosen
   provider; SMS only if owner wants + budget approved.
2. Image-upload storage (owner-chosen: Vercel Blob/Cloudinary/Supabase
   Storage) with type/size limits; admin product image upload.
3. Wire or hide the 9 not-wired admin pages per owner priority
   (banners/content/pages/promotions/settings/payments/refunds/returns/
   notifications); decide demo-fallback removal.
4. Shared rate limiting; CAPTCHA on public forms if abuse observed.
5. PII retention, account data export/deletion; supplier/purchase records
   if owner wants inventory purchasing.
6. Analytics (privacy-friendly) + Search Console submission.

## Phase 3 — Growth features (proposed, each separately approved)
1. Online payments: eSewa → Khalti → Fonepay/ConnectIPS, sandbox first,
   merchant credentials from owner, webhook verification, reconciliation
   into existing payments table. Never simulated.
2. Realtime support chat (only if async tickets prove insufficient).
3. Custom domain + Zalient migration/redirect decision (owner approval;
   Zalient untouched until then).
4. Loyalty/referral, abandoned-cart recovery, multi-language (Nepali) —
   only on owner request with real content.

## Approval gates
- Phase 1 start: owner approval of this plan (scope above).
- Any deploy: separate explicit approval each time.
- Env/secret changes: owner performs or explicitly authorises browser steps;
  secret values never in chat/docs.
- Paid services/domains/gateway fees: owner approval with cost stated first.
- Destructive actions (delete data/products, close Zalient): explicit approval.
