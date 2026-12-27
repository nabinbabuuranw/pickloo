# PICKLOO — Route Inventory (Phase 0, 2026-12-27)

67 page routes, 35 API route files. Protection key: Public · Login (Clerk
middleware redirect) · Role (server RBAC per API; page itself only requires
login, data denied without role).

## Public pages
/ · /shop · /categories · /best-sellers · /new-arrivals · /offers · /search ·
/products/[slug] (3 SSG) · /about · /contact · /faq · /shipping · /returns ·
/privacy · /terms · /cart · /checkout (guest COD allowed) · /track-order ·
/login/[[...rest]] · /register/[[...rest]] · /forgot-password ·
/reset-password · /verify-email · /payment/success · /payment/failed ·
/sitemap.xml · /robots.txt · /opengraph-image · /icon.jpg
Redirect: /products/cute-little-pickloo-250gm → /products/cute-little-pickloo-250g (301).

## Login-protected pages
/account + /account/{orders, orders/[id], addresses, notifications, payments,
profile, reviews, settings, support, wishlist}
/admin + /admin/{dashboard, orders, products, categories, coupons, inventory,
delivery, payments, refunds, returns, reviews, customers, staff, roles,
support, notifications, banners, content, pages, promotions, analytics,
reports, audit-logs, settings, login}
Department: /staff · /support · /inventory · /delivery · /finance
(Note: /delivery, /inventory, /finance, /support, /staff are department
dashboards, not public pages; public delivery info lives at /shipping.)

## APIs — public (validated, some rate-limited)
GET /api/health · GET /api/products · POST /api/orders (COD, idempotent) ·
POST /api/orders/track · POST /api/contact · POST /api/newsletter ·
GET+POST /api/reviews · GET+POST /api/support · POST /api/support/[id]/reply ·
GET /api/me/role (returns signedIn:false + empty modules when anonymous)

## APIs — login (own data only)
GET /api/account/orders · GET+PATCH /api/account/orders/[id] ·
GET+POST /api/account/addresses · PATCH+DELETE /api/account/addresses/[id] ·
GET /api/account/profile · GET+PATCH /api/notifications

## APIs — super_admin
GET /api/admin/orders · PATCH /api/admin/orders/[id] ·
GET+POST /api/admin/[resource] · PATCH+DELETE /api/admin/[resource]/[id]
(resources: products/categories/coupons/delivery/reviews/inbox/customers/
stats/audit per admin-resources) · GET+POST /api/admin/staff ·
PATCH /api/admin/staff/[email]

## APIs — department roles
Staff: GET+PATCH /api/staff/orders · GET /api/staff/activity
Support: GET /api/support-desk/tickets · PATCH /api/support-desk/tickets/[id] ·
POST /api/support-desk/tickets/[id]/reply
Inventory: GET+POST /api/inventory (adjust + CSV)
Delivery: GET+POST /api/delivery · PATCH /api/delivery/[id]
Finance: GET /api/finance · POST /api/finance/cod-collect ·
POST /api/finance/refunds · POST /api/finance/expenses ·
PATCH+DELETE /api/finance/expenses/[id]

## Live verification (anonymous, 2026-12-27)
200: /, /shop, /login, /sitemap.xml, /robots.txt, /api/health, /api/products.
307→/login: /admin, /staff, /account. 401: /api/admin/orders,
/api/admin/staff, /api/staff/orders, /api/support-desk/tickets,
/api/inventory, /api/delivery, /api/finance, /api/account/orders,
/api/notifications. /api/me/role 200 with signedIn:false.
Signed-in behaviour of every protected route: **unverified** this audit.
