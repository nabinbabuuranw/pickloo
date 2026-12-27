# PICKLOO — Risk Register (Phase 0, 2026-12-27)

Severity: Critical / High / Medium / Low. Status at audit time.

| # | Risk | Severity | Evidence / notes | Mitigation (phase) |
|---|------|----------|------------------|--------------------|
| R1 | Clerk secret key mismatch → signed-in users got 500; login may still be broken | High | Live incident 2026-12-27; code fail-safe in 82d5041; key re-copy in progress, unverified | Correct keys + signed-in smoke test (Phase 1, owner/browser) |
| R2 | Clerk Development keys in production (limits, dev behaviour, no prod guarantees) | High | X-Clerk-Auth-Reason: dev-browser-missing live | Clerk production instance + keys (Phase 1, owner account step) |
| R3 | Sitemap/robots/canonical publish localhost URLs | High (SEO) | Verified live; NEXT_PUBLIC_SITE_URL unset | Set env + redeploy (Phase 1) |
| R4 | Prices/stock/delivery/policy unconfirmed → wrong-price orders, oversell, disputes | High (business) | Seeded prices, stock NULL, fee NULL, areas empty | Owner confirmation, then admin entry (Phase 1) |
| R5 | Test order PKL-123386 still in live DB (pollutes stats/finance) | Medium | Track API returns it | Owner cancels in admin (Phase 1) |
| R6 | No verified DB backup/restore | High | Neon free plan; PITR/restore untested, unverified | Verify + restore drill + runbook (Phase 1) |
| R7 | Schema drift: lazy bootstrap, no migration history | Medium | db.ts SCHEMA string; unused Supabase migration | Versioned migrations (Phase 1–2) |
| R8 | Coupon usage limits not enforced → unlimited DEMO10 reuse | Medium | Columns exist; pricing ignores them | Transactional enforcement (Phase 1) |
| R9 | Missing security headers (CSP, frame, referrer) | Medium | Only HSTS observed live | next.config headers (Phase 1) |
| R10 | Rate limiting per-instance in-memory; no CAPTCHA | Medium | ratelimit.ts documented limitation | Shared store if abuse/traffic (Phase 2) |
| R11 | 500 responses echo err.message | Low | server/http.ts serverError | Generic messages (Phase 1) |
| R12 | No email/SMS notifications → missed orders/support | Medium | In-app only | Provider choice + templates (Phase 2, owner picks provider) |
| R13 | No image-upload storage; product images are repo files | Medium | URL/path field only | Storage bucket + upload controls (Phase 2) |
| R14 | Online payments absent (COD only) | Medium | Gateways disabled pending credentials | Merchant onboarding eSewa/Khalti/Fonepay (Phase 3, owner credentials) |
| R15 | No realtime chat | Low | Async tickets work | Only if owner wants it (Phase 3) |
| R16 | Test gaps: no API/E2E/visual QA | Medium | 73 unit tests only | E2E smoke + screenshot QA (Phase 1–2) |
| R17 | PII retention/deletion/export not implemented | Medium | Orders/support/newsletter PII | Policy + tooling decision (Phase 2) |
| R18 | Demo-mode code paths remain (reachable only without DB) | Low | Labelled demo fallback by design | Keep as fallback or remove after launch (Phase 2 decision) |
| R19 | 9 admin pages not wired in real mode | Low | Honest placeholders | Wire or hide per owner priority (Phase 2) |
| R20 | Free-tier limits (Vercel/Neon/Clerk) under real traffic | Medium | All free plans | Monitor; upgrade decision with owner before campaigns |
| R21 | Single-admin bus factor (ADMIN_EMAILS bootstrap) | Low | Owner emails only | Add second super_admin via staff_roles (owner decision) |
| R22 | Zalient store still live in parallel (duplicate storefront/SEO) | Medium | pickloo.zalient.shop untouched by design | Owner decision: redirect/close after launch (separate approval) |

No Critical risks found: anonymous surface leaks no data, orders cannot be
price-tampered from the client, payments take no card data, secrets are not
in the repo (spot-checked).
