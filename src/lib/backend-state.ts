/**
 * Pure client backend-state logic (unit-tested, no React).
 *
 * The cold-start bug this pins: a failed /api/health fetch used to be
 * cached as "database not configured", flipping checkout into DEMO
 * mode on the live site. Now a failed/invalid health response is
 * `unknown` — never `not-configured` — only definitive answers are
 * cached, unknown/warming/down are retried, and a demo order can
 * never be created in production.
 */
export type BackendStatus =
  | "unknown" // health check failed/invalid — we do not know yet
  | "ready" // DB configured and answering
  | "warming" // DB configured, cold start in progress (orders still try)
  | "down" // DB configured but genuinely unreachable (refuse orders)
  | "not-configured"; // server definitively reports no DATABASE_URL

export interface BackendInfo {
  status: BackendStatus;
  dbConfigured: boolean;
  clerkConfigured: boolean;
  /** True only when the DB is down — warming never blocks ordering. */
  dbDegraded: boolean;
}

export const UNKNOWN_BACKEND: BackendInfo = {
  status: "unknown",
  dbConfigured: false,
  clerkConfigured: false,
  dbDegraded: false,
};

/** Parse an /api/health body. Anything malformed is `unknown`. */
export function parseBackendHealth(data: unknown): BackendInfo {
  if (!data || typeof data !== "object") return UNKNOWN_BACKEND;
  const d = data as Record<string, unknown>;
  if (typeof d.dbConfigured !== "boolean") {
    // Public health is { ok } only; detail is admin-only.
    if (d.ok === true) return { status: "ready", dbConfigured: true, clerkConfigured: true, dbDegraded: false };
    if (d.ok === false) return { status: "down", dbConfigured: true, clerkConfigured: true, dbDegraded: true };
    return UNKNOWN_BACKEND;
  }
  const clerkConfigured = Boolean(d.clerkConfigured);
  if (!d.dbConfigured)
    return { status: "not-configured", dbConfigured: false, clerkConfigured, dbDegraded: false };
  const state = d.dbState;
  if (state === "warming")
    return { status: "warming", dbConfigured: true, clerkConfigured, dbDegraded: false };
  if (state === "down")
    return { status: "down", dbConfigured: true, clerkConfigured, dbDegraded: true };
  if (state === "ok")
    return { status: "ready", dbConfigured: true, clerkConfigured, dbDegraded: false };
  // Older health payloads without dbState.
  if (d.dbHealthy === true)
    return { status: "ready", dbConfigured: true, clerkConfigured, dbDegraded: false };
  if (d.dbHealthy === false || d.degraded === true)
    return { status: "down", dbConfigured: true, clerkConfigured, dbDegraded: true };
  return UNKNOWN_BACKEND;
}

/**
 * Only definitive answers are cached for the session. Unknown,
 * warming and down must be re-checked (next mount / refresh / retry)
 * instead of pinning the whole session to a cold-start flap.
 */
export function shouldCacheBackend(info: BackendInfo): boolean {
  return info.status === "ready" || info.status === "not-configured";
}

/** Retry schedule for unknown/warming/down: 0.6s, 1.5s, 3s, then stop. */
export const BACKEND_RETRY_DELAYS_MS = [600, 1500, 3000] as const;
export function backendRetryDelayMs(
  status: BackendStatus,
  attempt: number,
): number | null {
  if (status === "ready" || status === "not-configured") return null;
  return BACKEND_RETRY_DELAYS_MS[attempt] ?? null;
}

/**
 * Demo-order gate: a labelled demo order may ONLY be created outside
 * production when the server definitively reports no database.
 * Unknown/warming/down/ready never fall through to demo.
 */
export function canCreateDemoOrder(input: {
  status: BackendStatus;
  isProduction: boolean;
}): boolean {
  return !input.isProduction && input.status === "not-configured";
}

export type CheckoutMode = "real" | "demo" | "blocked";
export function checkoutMode(input: {
  status: BackendStatus;
  isProduction: boolean;
}): CheckoutMode {
  if (input.status === "ready" || input.status === "warming") return "real";
  if (canCreateDemoOrder(input)) return "demo";
  return "blocked"; // unknown, down, or production without a database
}

/** Submit label — never says "demo" in production, in any state. */
export function checkoutSubmitLabel(input: {
  status: BackendStatus;
  isProduction: boolean;
  placing: boolean;
  payMethod: string;
  loading: boolean;
}): string {
  if (input.placing) return "Placing order…";
  if (input.loading || input.status === "unknown")
    return "Checking ordering…";
  const mode = checkoutMode(input);
  if (mode === "demo") return "Create Demo Order";
  if (mode === "blocked") return "Ordering unavailable";
  return input.payMethod === "cod"
    ? "Place Order (Cash on Delivery)"
    : "Place Order & Pay Online";
}
