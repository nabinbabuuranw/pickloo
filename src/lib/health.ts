/**
 * Health status composition (pure, unit-tested). Honest degradation:
 * a configured-but-unreachable DB or a catalogue running on its code
 * fallback is `degraded`; an unconfigured DB is the labelled demo mode,
 * reported via dbConfigured=false rather than as a fault. No error
 * messages or connection details ever leave through /api/health.
 */
export interface HealthInput {
  dbConfigured: boolean;
  /** Result of the live DB ping; null when not configured / not run. */
  dbPingOk: boolean | null;
  catalogueDegraded: boolean;
  clerkConfigured: boolean;
  ownerEmailConfigured: boolean;
  siteUrl: string;
  /** Configured gateway names only — never keys or merchant codes. */
  paymentGateways?: string[];
}

export function buildHealthStatus(input: HealthInput) {
  const dbHealthy = input.dbConfigured ? input.dbPingOk === true : false;
  const degraded =
    input.catalogueDegraded || (input.dbConfigured && !dbHealthy);
  return {
    ok: !degraded,
    dbConfigured: input.dbConfigured,
    dbHealthy,
    catalogueDegraded: input.catalogueDegraded,
    degraded,
    clerkConfigured: input.clerkConfigured,
    ownerEmailConfigured: input.ownerEmailConfigured,
    // Go-live blockers monitoring/owner can see without secrets.
    blockers: [
      ...(input.ownerEmailConfigured ? [] : ["order-email-not-configured"]),
      ...(input.clerkConfigured ? [] : ["clerk-not-configured"]),
      ...(input.dbConfigured && !dbHealthy ? ["database-unhealthy"] : []),
    ],
    paymentGateways: input.paymentGateways ?? [],
    siteUrl: input.siteUrl,
  };
}
