# Clerk production instance — owner steps

Status (2026-12-27): the site runs Clerk **development** keys
(`pk_test_…` / `sk_test_…`). Development instances show Clerk dev
warnings, use shared OAuth credentials, and are not for real customers.
A production instance **requires a custom domain the owner controls** —
`pickloo.vercel.app` cannot be used. Nothing here can be faked or done
from code; the steps below are owner/dashboard work.

## Prerequisites

- A custom domain (e.g. `pickloo.com.np` or similar) registered to the
  owner, with DNS access at the registrar.
- Access to: Clerk dashboard (Pickloo app), Vercel project env vars,
  Google Cloud Console (for Google sign-in).

## Steps

1. **Add the domain in Vercel first.** Vercel project → Settings →
   Domains → add the domain, create the DNS records Vercel shows at the
   registrar, wait until Vercel marks the domain valid and HTTPS works.
2. **Create the Clerk production instance.** Clerk dashboard → Pickloo
   app → instance switcher (top-left, currently Development) →
   "Create production instance" / clone development settings when
   offered. Enter the custom domain exactly as added in Vercel.
3. **Add Clerk's DNS records.** Clerk shows a set of CNAME records
   (typically for `clerk`, `accounts`, and mail subdomains of your
   domain). Copy each host/value **exactly as Clerk displays them**
   into the registrar's DNS — do not guess values. Wait in the Clerk
   dashboard until every record shows verified (can take minutes to
   hours). Do not swap keys before verification passes.
4. **Re-check production auth settings** (they start from cloned dev
   settings, but verify): email + password enabled, Google enabled,
   sign-up/sign-in URLs point at the production domain
   (`/login`, `/register` on the site).
5. **Google OAuth production credentials.** Production instances cannot
   use Clerk's shared Google credentials. In Google Cloud Console
   create an OAuth 2.0 Web client, add the redirect URI Clerk shows in
   its Google connection settings (production instance), then paste the
   Google Client ID/Secret into Clerk's Google connection. Without
   this, "Continue with Google" will fail in production.
6. **Swap keys in Vercel env (Production only).** Clerk production
   instance → API Keys: copy `pk_live_…` into
   `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `sk_live_…` into
   `CLERK_SECRET_KEY` in Vercel → Settings → Environment Variables,
   scoped to **Production**. Keep the `pk_test_`/`sk_test_` pair only
   for Preview/Development if wanted. Never commit keys to the repo or
   paste them in chat. Also set `NEXT_PUBLIC_SITE_URL` to
   `https://<custom-domain>` so canonical/OG/sitemap follow the domain.
7. **Redeploy** (env changes need a new deployment) and verify on the
   custom domain:
   - `/api/health` shows `clerkConfigured: true`;
   - `/admin/launch` "Clerk production keys" item turns done
     (it checks for a `pk_live_` publishable key);
   - sign up a fresh customer, sign out, sign in again;
   - sign in with an `ADMIN_EMAILS` account → `/admin` opens;
   - place a COD test order signed in, then cancel it in admin.
8. **Re-create staff access.** Production is a new user pool: dev users
   do **not** carry over, and staff must sign up again with the same
   email, then admin re-adds them in `/admin` → Staff/Roles
   (`staff_roles` is keyed by email, enforced server-side).

## Notes / gotchas

- Sessions reset at cutover: everyone signed in on dev keys is signed
  out. Do the swap at a quiet time.
- If Clerk DNS is not verified, production sign-in will not work —
  revert Vercel env to the dev keys and redeploy to roll back.
- Email sending (verification codes) uses Clerk's production mail
  domain once the mail CNAMEs verify; test a real sign-up email.
- After cutover, update any place still linking `pickloo.vercel.app`
  (Instagram bio, etc.) to the custom domain.
