# Demo-to-real gap audit (Prompt 5, 2026-12-27)

Local audit + fixes only; nothing deployed by this pass. Live context:
Neon Postgres via `DATABASE_URL`, DB products/orders/stock/coupons,
server `POST /api/orders` (transaction + idempotency + stock), track by
order id + phone, Clerk roles in DB `staff_roles` enforced server-side,
`/admin/login`, COD end-to-end, gateways disabled pending credentials.

## Why no Prisma/Drizzle

The existing `pg` layer (`src/lib/server/db.ts` + typed query modules)
already works in production: pooled queries, explicit transactions for
orders/stock/coupon usage, migrations baseline + backup runbook in
place. Adding an ORM now would mean a second schema source of truth,
codegen in the build, and re-verifying every money path — risk with no
user-visible gain. Revisit only if query count/complexity outgrows the
hand-written modules; if adopted later, introspect the live schema,
never `db push` over production.

## Demo artifacts inventory (grep: DEMO-1002, DEMO10, example.invalid,
demo.seed, demo notifications, Demo Super Admin / Order Manager)

All remaining hits are inside the **demo fallback layer**
(`src/lib/demo-db/index.ts` seed + `DemoProvider`) or tests/docs/launch
checks. Assessment: **keep, clearly gated** — removing it is a rewrite
of every account/admin page's no-DB mode, and it is the labelled
fallback when `DATABASE_URL` is absent:

- Pages switch real vs demo via `useBackend()` (`/api/health`
  `dbConfigured`): account, admin, checkout, track-order. Demo mode is
  labelled ("Demo checkout", "Admin console · demo", demo banner).
- Server never seeds demo data: no DEMO10 coupon seed
  (`src/lib/server/db.ts`, `pricing.ts` COUPONS is empty; coupons are
  DB/admin-managed only), no demo orders/staff in Postgres.
- Seed identities (`Demo Super Admin`, `demo@example.invalid`,
  DEMO-1001…1007, `demo.seed` audit row) exist only in the visitor's
  own localStorage when the backend is absent. They grant no server
  access: admin APIs require Clerk + `ADMIN_EMAILS`/`staff_roles`.

### Leaks fixed in this pass (demo data affecting real mode)

1. **Cart + checkout coupon display** priced coupons from the demo seed
   even with the real backend, so DEMO10 showed a discount the server
   might not grant (and real admin coupons showed none). Now real mode
   shows "validated when you place the order" and display totals carry
   no demo discount; the server transaction is the only pricing truth.
2. **Homepage promo banner** read the visitor's local demo banner even
   live. Now real/loading mode uses the verified-facts fallback only.
3. **Resend owner email** silently returned `not-configured`. Now it
   logs an explicit line (order id only, no PII) when not configured
   or failed; still never claims a send that did not happen.

### Owner admin actions (cannot fix from code)

- Live DB **DEMO10** row: deactivate in `/admin/coupons` unless owner
  confirms keeping it (`/admin/launch` flags it while active).
- Test order **PKL-123386**: cancel in `/admin/orders`
  (`/admin/launch` flags it until cancelled).

## Minimum order + delivery zones (unconfigured, honest)

- `src/lib/delivery.ts`: `zones: []` — owner has not confirmed
  districts/fees/free threshold/dispatch days. Checkout therefore uses
  a free-text district, states "delivery charge confirmed by phone",
  and server totals carry `delivery_paisa = 0`. No fee is invented.
- **No minimum order exists** in code or config: a single 250g jar is a
  valid order (pinned by `tests/prompt5.test.ts`). If the owner wants
  a minimum, it must be added to server pricing + checkout together —
  client-only validation would be bypassable.
- When zones are confirmed, fill `DELIVERY_CONFIG.zones`; checkout then
  limits the district select to served districts and shows fees.

## Notifications

- In-app notification to each `ADMIN_EMAILS` address on every order.
- Owner email via Resend is env-gated (`RESEND_API_KEY`,
  `ORDER_NOTIFICATION_EMAIL`, `ORDER_NOTIFICATION_FROM` — names in
  `.env.example`): all three set → sends; otherwise logs
  "owner email not sent … Resend env not configured (in-app only)".
- WhatsApp/SMS: no provider configured, not claimed anywhere.

## Payments

- COD is the only live method. eSewa/Khalti/Fonepay are
  `available: false` in `src/lib/validation.ts` ("coming soon — setup
  pending"); merchant env var names are documented in `.env.example`
  (`ESEWA_MERCHANT_CODE`, `ESEWA_SECRET_KEY`, `KHALTI_SECRET_KEY`,
  `FONEPAY_MERCHANT_CODE`, `FONEPAY_SECRET_KEY`, no values). Enabling
  needs owner merchant accounts + sandbox verification first.

## Checklist

Done (code): server-priced COD orders, stock/idempotency, track by
order+phone, server-enforced roles, launch screen, OG/canonical/
sitemap, demo leaks above fixed, env names documented, Clerk prod
steps in `docs/CLERK_PRODUCTION.md`.

Gap (code, later): demo fallback layer still ships in the bundle
(gated, labelled); banner/content publishing still demo-layer only;
no minimum-order/delivery-zone enforcement until owner data exists.

Needs owner: merchant accounts (eSewa/Khalti/Fonepay), real content
(prices/stock/food info/delivery zones+fees/support hours/policy
approval), custom domain, Clerk production instance + Google OAuth
prod credentials, Resend env, DEMO10 deactivation, PKL-123386 cancel.
