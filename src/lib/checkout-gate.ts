/** Emergency only: guest checkout. Unset = an account is required (owner rule 2027-01-02). */
export function guestCheckoutAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return env.ALLOW_GUEST_CHECKOUT === "true";
}
/** Compat field for /api/me/role (old bundles): true unless emergency guest mode. */
export function loginRequiredAtCheckout(env: Record<string, string | undefined> = process.env): boolean {
  return !guestCheckoutAllowed(env);
}
