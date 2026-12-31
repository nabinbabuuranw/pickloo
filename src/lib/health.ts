/**
 * Health status composition (pure, unit-tested). Honest degradation:
 * a configured-but-down DB or a catalogue running on its fallback is
 * `degraded`; a database still waking from cold start is `warming` —
 * NOT unhealthy and never a go-live blocker (only `down` blocks).
 * An unconfigured DB is the labelled demo mode, reported via
 * dbConfigured=false rather than as a fault. No error messages or
 * connection details ever leave through /api/health.
 */
export type HealthDbState = "ok" | "warming" | "down";

export interface HealthInput {
  dbConfigured: boolean;
  /** Tri-state probe result; null when not configured / not run. */
  dbState?: HealthDbState | null;
  /** Legacy boolean ping (kept for older callers/tests). */
  dbPingOk?: boolean | null;
  catalogueDegraded: boolean;
  catalogueStale?: boolean;
  clerkConfigured: boolean;
  ownerEmailConfigured: boolean;
  siteUrl: string;
  /** Configured gateway names only — never keys or merchant codes. */
  paymentGateways?: string[];
  /** Configured booleans only — never values. */
  notificationChannels?: { email: boolean; telegram: boolean; whatsapp: boolean };
}

export function buildHealthStatus(input: HealthInput) {
  const dbState: HealthDbState | null = !input.dbConfigured
    ? null
    : input.dbState ??
      (input.dbPingOk === true ? "ok" : input.dbPingOk === false ? "down" : null);
  const dbHealthy = dbState === "ok";
  const warming = dbState === "warming";
  const down = input.dbConfigured && dbState === "down";
  // Warming alone is not degradation; a stale/degraded catalogue or a
  // genuinely down database is.
  const degraded = input.catalogueDegraded || down;
  return {
    ok: !degraded,
    dbConfigured: input.dbConfigured,
    dbState,
    dbHealthy,
    warming,
    catalogueDegraded: input.catalogueDegraded,
    catalogueStale: input.catalogueStale ?? false,
    degraded,
    clerkConfigured: input.clerkConfigured,
    ownerEmailConfigured: input.ownerEmailConfigured,
    // Go-live blockers monitoring/owner can see without secrets.
    // Warming never blocks — only a down database does.
    blockers: [
      ...(input.ownerEmailConfigured ? [] : ["order-email-not-configured"]),
      ...(input.clerkConfigured ? [] : ["clerk-not-configured"]),
      ...(down ? ["database-unhealthy"] : []),
    ],
    paymentGateways: input.paymentGateways ?? [],
    notificationChannels: input.notificationChannels ?? { email: input.ownerEmailConfigured, telegram: false, whatsapp: false },
    siteUrl: input.siteUrl,
  };
}
