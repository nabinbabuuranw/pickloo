# PICKLOO — Security Audit (Phase 0, 2026-12-27)

Scope: code review + anonymous live probes. No penetration test, no
authenticated testing (login unverified at audit time), no secrets read.

## Authentication & authorisation
- Clerk (@clerk/nextjs) register/login; server verifies session via Clerk
  SDK; `getSessionUser()` fails closed (null) on any error or missing keys.
- Page protection: proxy middleware `auth.protect()` for /account /admin
  /staff /support /inventory /delivery /finance → 307 to /login (verified live).
- API authorisation is server-side per route (not just UI hiding):
  requireModule/requireSuperAdmin RBAC; ADMIN_EMAILS env bootstraps
  super_admin; staff_roles table grants department roles by email;
  unset ADMIN_EMAILS + no role row = closed. Unauthenticated department/
  admin/account APIs verified 401 live; customers get 403 by design.
- Incident 2026-12-27: mismatched CLERK_SECRET_KEY made middleware throw
  "secret-key-invalid" → 500 for visitors with Clerk cookies. Fixed in
  82d5041: key-format gate + try/catch degrading to public pages / login
  redirect + clearing bad Clerk cookies. Root cause (wrong key in env)
  fix was in progress in browser at audit time — **unverified**.
- Clerk Development instance keys are used in production. Dev instances have
  lower limits and dev-browser behaviour (X-Clerk-Auth-Reason: dev-browser-
  missing observed live). Production instance required before real launch.

## Input validation & injection
- Zod schemas on order/contact/newsletter/support/reviews/account/admin/
  department write endpoints; invalid bodies → 400 with field errors.
- SQL: parameterised queries throughout server layer (no string-built SQL
  with user input found). Server re-prices orders from DB; client totals
  never trusted. Refunds capped; stock adjustments validated non-negative.
- XSS: React escaping by default; JSON-LD via JSON.stringify of static data;
  no user HTML rendering found. CSV export escapes quotes/commas/newlines
  (formula-injection prefixing not applied — low risk, note for Phase 1).

## Abuse controls
- Rate limits (per-instance in-memory, resets on redeploy): orders 10/10min,
  track 30/10min, contact/newsletter/reviews 5/10min, keyed by
  x-forwarded-for. Documented limitation: not shared across serverless
  instances; move to shared store if traffic/abuse grows.
- Order tracking requires ID + phone match. Idempotency key on checkout.
- No CAPTCHA/bot protection on forms (Clerk handles auth-side bot checks).

## Secrets & configuration
- Secrets only in Vercel env (DATABASE_URL, CLERK_SECRET_KEY, ADMIN_EMAILS);
  .env.example contains names/placeholders only; .gitignore excludes .env*.
  No secret values in repo found in this audit (spot check, not full history scan).
- NEXT_PUBLIC_SITE_URL unset live → sitemap/robots/canonical use
  http://localhost:3000 (integrity/SEO issue, verified live).
- Payment gateway env names reserved in .env.example; no gateway code or
  credentials present. COD only — no card data ever touches the site.

## Transport & headers
- HTTPS via Vercel; HSTS present live (max-age=63072000, preload).
- Missing (not configured in next.config): Content-Security-Policy,
  X-Frame-Options/frame-ancestors, Referrer-Policy, Permissions-Policy,
  X-Content-Type-Options (Vercel may add some defaults — only HSTS observed
  on homepage response in this audit).
- DB connection SSL uses rejectUnauthorized:false (encrypted, not
  cert-verified) — typical Neon pooler setup; tighten if Neon CA pinning
  is available on the plan.

## Uploads, PII, logging
- No file-upload endpoint exists (image = URL/path field) — no upload attack
  surface today; adding storage later needs type/size/AV controls.
- PII stored: customer name/phone/email/address, support messages, newsletter
  emails. No retention/deletion policy implemented; account data export/
  deletion not built. Audit logs record actor+action for admin/department ops.
- serverError() returns err.message to clients on 500 — could leak internal
  detail; genericise in Phase 1.

## Priority fixes proposed (Phase 1)
1. Correct Clerk production keys; verify signed-in admin + staff flows.
2. Set NEXT_PUBLIC_SITE_URL=https://pickloo.vercel.app (or custom domain).
3. Security headers in next.config; generic 500 messages; CSV formula guard.
4. Shared rate limiting + optional CAPTCHA on public forms if abuse appears.
5. PII retention + account deletion/export decision with owner.
