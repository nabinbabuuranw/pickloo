# PICKLOO payments — eSewa / Khalti / Fonepay (Prompt 13)

COD is unchanged. A gateway appears at checkout only when its env
pair is set in Vercel; `/api/health` lists configured gateway names
(never keys). A browser redirect is a hint only: orders are marked
paid solely after a server-to-server provider status/lookup call
confirms status + amount + reference + transaction id. Duplicate
callbacks are ignored. Unpaid online orders are cancelled and stock
restored after 30 minutes (lazy sweep on payment-method/retry calls).

## Env vars (Vercel → pickloo → Settings → Environment Variables)
- eSewa: `ESEWA_MERCHANT_CODE`, `ESEWA_SECRET`, `ESEWA_ENV=sandbox|production`
- Khalti: `KHALTI_PUBLIC_KEY`, `KHALTI_SECRET_KEY`, `KHALTI_ENV=sandbox|production`
- Fonepay: `FONEPAY_MERCHANT_CODE`, `FONEPAY_SECRET`, `FONEPAY_ENV=sandbox|production`,
  plus `FONEPAY_USERNAME` + `FONEPAY_PASSWORD` (merchant-panel login,
  required for Dynamic QR + status verification; without them the
  hosted redirect is offered but verification fails closed — do not
  enable Fonepay for real money until these are set).

## Credentials the owner must obtain (merchant KYC)
1. eSewa merchant account → product/merchant code + secret key
   (sandbox first: public EPAYTEST values from developer.esewa.com.np).
2. Khalti merchant account (test-admin.khalti.com for sandbox,
   admin.khalti.com for production) → public key + live secret key.
   Note Khalti's per-transaction cap until KYC limit is lifted.
3. Fonepay merchant enrolment via acquiring bank → merchant code
   (PID), secret key, merchant-panel username + password.

## Before real money
Set sandbox env, redeploy, pay a sandbox order end-to-end for each
gateway, confirm admin order detail shows a verified attempt, then
swap to production credentials + `*_ENV=production` and redeploy.
Refunds: record per gateway with the provider reference in
Admin → Refunds, or mark manual when the gateway has no refund API.
