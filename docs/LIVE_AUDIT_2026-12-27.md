# PICKLOO live audit — 2026-12-27 (pickloo.vercel.app)

Method: HTTP smoke of storefront/account/admin/department routes and
APIs (status, redirects, internal links/images, headers, sitemap/
robots), invalid-input API probes only (no real order/ticket created,
no credentials used). Fixes landed locally on `zip-core-replace`;
nothing deployed.

## Healthy (verified live)

- 200: `/`, `/shop` (+sort/category/wishlist params), all 3 product
  pages (unknown slug 404), `/search` (+empty-result state),
  `/categories`, `/best-sellers`, `/new-arrivals`, `/offers`, `/cart`,
  `/checkout`, `/login`, `/register`, `/track-order`, `/contact`,
  `/about`, `/faq`, `/shipping`, `/returns`, `/privacy`, `/terms`,
  `/robots.txt`, `/sitemap.xml` (17 URLs, all live routes).
- Auth gates correct: `/account*`, `/staff`, `/support` (department),
  `/inventory`, `/delivery`, `/finance` → `/login`; `/admin*` →
  `/admin/login`. Admin APIs 401 unauthenticated; `/api/me/role`
  reports signed-out honestly.
- `/api/health`: db + Clerk configured. `/api/products`: 3 real jars
  Rs. 475/950/1,800. Track with wrong ID+phone → generic 404. Invalid
  order payload → 400 with field errors. No demo wording/prices on
  storefront; compare-at prices not shown to shoppers.
- All internal links from home/shop/product/cart/checkout/search/
  login/register/track/contact resolve 200; hero/product images 200
  with responsive `sizes`; viewport meta present; hero uses clamp
  type + `overflow-x-clip` (no fixed-width overflow found in CSS).
- Security headers present: HSTS, nosniff, SAMEORIGIN, referrer-policy.

## Issues found

| # | Severity | Issue | Root cause | Fix (local branch) |
| --- | --- | --- | --- | --- |
| 1 | Medium | `/api/delivery-zones` 404; no zones/dashboard/tickets/readiness admin live | Zip-core features not yet built/deployed | Implemented on branch (see ZIP_CORE_REPLACE.md); needs deploy |
| 2 | Medium | Owner order email off (`ownerEmailConfigured:false`) | Resend env not set in Vercel | Code accepts `ORDER_NOTIFICATION_TO/FROM`; owner must set env + verify domain |
| 3 | Medium | Guests cannot open/check a support ticket (`/support` is the staff department, tickets need an account) | Only account tickets + contact form existed | Guest ticket API + form/lookup on `/contact`, owner notified |
| 4 | Low | `/shop?sort=…&category=…` ignored (state not shareable) | ShopBrowser kept sort/category in local state only | Server passes validated `sort`/`category` params as initial state |
| 5 | Low | Availability filter "to confirm" did nothing | Filter only implemented the in-stock branch | `to-confirm` now filters to unknown-stock products |
| 6 | Low | `/cart`, `/checkout`, `/track-order` had the generic home `<title>` | Client pages with no metadata | Route `layout.tsx` metadata (cart/checkout noindex) |
| 7 | Low | Coupon admin UI hid fixed-amount/limits/dates/reactivate; product SKU not editable | UI lagged the API | UI completed in `admin-real.tsx` |
| 8 | Info | Admin delivery settings text claimed fee "not wired into totals" | Stale copy | Updated; zones are the fee source now |

## Remaining / owner decisions (not code defects)

- Delivery districts/fees/free threshold: owner creates zones in
  `/admin/zones` after deploy (checkout unchanged until then).
- Resend env + verified sender domain; Clerk production keys check;
  stock counts; food facts (ingredients/allergens/licence); final
  price confirmation; DEMO10/test-order cleanup if still present —
  all tracked live on `/admin/launch-readiness`.
- Online payments (eSewa/Khalti/Fonepay): merchant credentials +
  sandbox verification required; COD only until then.
- Signed-in customer/staff/admin flows could not be audited without
  credentials — verify after deploy with real accounts.
- Mobile layout verified by CSS/responsive-image inspection + viewport
  meta, not a real device/browser render in this audit.

## Production readiness

Code: tests/typecheck/build green on branch (see commit). Deploy is
additive-schema only with self-bootstrap; main risks are owner env
(Resend) and the zone activation decision, both safe by default.
Exact deploy steps: docs/ZIP_CORE_REPLACE.md.
