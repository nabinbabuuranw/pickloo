/** Checkout funnel events: counts only, no PII ever. */
export const CHECKOUT_EVENTS = ["details_valid","auth_shown","auth_done","order_created","auth_abandoned"] as const;
export type CheckoutEvent = (typeof CHECKOUT_EVENTS)[number];
export function userAgentClass(ua: string): "ios" | "android" | "desktop" {
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "desktop";
}
export function funnelSummary(rows: { event: string; attempts: number; avgSubtotalPaisa: number }[]) {
  const get = (e: string) => rows.find((r) => r.event === e);
  const reached = get("auth_shown")?.attempts ?? 0;
  const signedIn = get("auth_done")?.attempts ?? 0;
  const placed = get("order_created")?.attempts ?? 0;
  return {
    reached, signedIn, placed,
    lost: Math.max(0, reached - signedIn),
    avgCompletedPaisa: get("order_created")?.avgSubtotalPaisa ?? 0,
    avgLostPaisa: get("auth_abandoned")?.avgSubtotalPaisa ?? 0,
  };
}
