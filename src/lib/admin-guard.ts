/**
 * Admin layout guard decision (pure, unit-tested).
 *
 * - /admin/login is always reachable (it is where the guard sends people).
 * - Without Clerk keys the labelled demo admin renders as before; the
 *   APIs still fail closed on their own auth checks.
 * - With Clerk configured: no signed-in actor -> /admin/login; a
 *   signed-in non-super-admin gets an access-denied panel (redirecting
 *   them to login would loop, they are already signed in).
 */
export type AdminGuardDecision = "allow" | "redirect-login" | "denied";

export function adminGuardDecision(input: {
  pathname: string | null;
  clerkConfigured: boolean;
  hasActor: boolean;
  role: string | null;
}): AdminGuardDecision {
  if (input.pathname?.startsWith("/admin/login")) return "allow";
  if (!input.clerkConfigured) return "allow";
  if (!input.hasActor) return "redirect-login";
  if (input.role !== "super_admin") return "denied";
  return "allow";
}
