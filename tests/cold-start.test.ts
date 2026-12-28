import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  classifyDbError, dbRetryDelayMs, DB_POOL_CONFIG, isTransientDbError,
  withDbRetry,
} from "@/lib/server/db";
import {
  catalogueCacheDecision, CATALOGUE_FRESH_TTL_MS, CATALOGUE_STALE_MAX_MS,
} from "@/lib/server/catalogue";
import { buildHealthStatus } from "@/lib/health";
import {
  backendRetryDelayMs, canCreateDemoOrder, checkoutMode,
  checkoutSubmitLabel, parseBackendHealth, shouldCacheBackend,
} from "@/lib/backend-state";

/**
 * Cold-start DB flap + demo-checkout fix pins.
 * Root causes: health probe bootstrapped the whole schema against a
 * waking Neon compute and reported it unhealthy; a failed health
 * fetch was cached as "not configured", flipping live checkout to
 * DEMO orders. Warming is not down, unknown is not not-configured,
 * and production never creates a demo order.
 */
const root = path.resolve(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");

describe("pool + transient classification", () => {
  it("pool waits out a cold start: 15s connect / 30s query / 15s statement / keepAlive", () => {
    expect(DB_POOL_CONFIG.connectionTimeoutMillis).toBe(15000);
    expect(DB_POOL_CONFIG.query_timeout).toBe(30000);
    expect(DB_POOL_CONFIG.statement_timeout).toBe(15000);
    expect(DB_POOL_CONFIG.keepAlive).toBe(true);
  });
  it("pool has an idle-client error listener (cannot crash the process)", () => {
    expect(read("src/lib/server/db.ts")).toContain('pool.on("error"');
  });
  it("classifies cold-start shapes as warming, config/SQL errors as down", () => {
    for (const err of [
      { code: "ECONNREFUSED" }, { code: "ECONNRESET" }, { code: "ETIMEDOUT" },
      { code: "57P03" }, { code: "08006" }, { code: "42P01" },
      { code: "57014" }, new Error("db ping timeout"),
      new Error("timeout expired"), new Error("Connection terminated unexpectedly"),
    ]) expect(classifyDbError(err)).toBe("warming");
    for (const err of [
      { code: "28P01" }, { code: "3D000" }, { code: "42501" },
      { code: "23505" }, new Error("password authentication failed"), null,
    ]) expect(classifyDbError(err)).toBe("down");
  });
  it("SQL errors are never transient", () => {
    expect(isTransientDbError({ code: "23505" })).toBe(false);
    expect(isTransientDbError({ code: "42P01" })).toBe(false);
  });
});

describe("transient retry with backoff", () => {
  it("retries transient failures with growing backoff, then succeeds", async () => {
    const delays: number[] = [];
    let calls = 0;
    const result = await withDbRetry(async () => {
      calls += 1;
      if (calls < 3) throw Object.assign(new Error("reset"), { code: "ECONNRESET" });
      return "ok";
    }, { retries: 2, sleep: async (ms) => { delays.push(ms); } });
    expect(result).toBe("ok");
    expect(calls).toBe(3);
    expect(delays).toEqual([dbRetryDelayMs(0), dbRetryDelayMs(1)]);
    expect(delays[1]).toBeGreaterThan(delays[0]);
  });
  it("never retries a non-transient error", async () => {
    let calls = 0;
    await expect(withDbRetry(async () => {
      calls += 1;
      throw Object.assign(new Error("dup"), { code: "23505" });
    }, { retries: 3, sleep: async () => {} })).rejects.toThrow("dup");
    expect(calls).toBe(1);
  });
  it("query() bootstraps outside the read retry; probes never bootstrap", () => {
    const db = read("src/lib/server/db.ts");
    const queryBody = db.slice(db.indexOf("export async function query<"));
    expect(queryBody.indexOf("await ensureSchema()"))
      .toBeLessThan(queryBody.indexOf("withDbRetry(run)"));
    expect(db).toContain("export async function queryRaw");
    const ping = db.slice(db.indexOf("export async function pingDatabase"));
    expect(ping).toContain("queryRaw");
    expect(ping).not.toContain("ensureSchema");
    const catalogue = read("src/lib/server/catalogue.ts");
    const probe = catalogue.slice(catalogue.indexOf("export async function pingCatalogue"));
    expect(probe).toContain("queryRaw");
    expect(probe).not.toContain("ensureSchema");
    expect(probe).not.toContain("await query(");
  });
});

describe("catalogue last-good cache", () => {
  it("fresh 15s, stale up to 10m, then expired", () => {
    expect(CATALOGUE_FRESH_TTL_MS).toBe(15000);
    expect(CATALOGUE_STALE_MAX_MS).toBe(600000);
    const t0 = 1_000_000;
    expect(catalogueCacheDecision(t0, null)).toBe("empty");
    expect(catalogueCacheDecision(t0 + 15000, t0)).toBe("fresh");
    expect(catalogueCacheDecision(t0 + 15001, t0)).toBe("stale");
    expect(catalogueCacheDecision(t0 + 600000, t0)).toBe("stale");
    expect(catalogueCacheDecision(t0 + 600001, t0)).toBe("expired");
  });
  it("/api/products reports degraded + stale; product page banners when degraded", () => {
    expect(read("src/app/api/products/route.ts")).toContain("degraded, stale");
    const page = read("src/app/products/[slug]/page.tsx");
    expect(page).toContain("having trouble loading live product details");
    expect(page).toContain("stale");
  });
});

describe("health tri-state", () => {
  const base = {
    dbConfigured: true, catalogueDegraded: false, clerkConfigured: true,
    ownerEmailConfigured: true, siteUrl: "https://example.test",
  };
  it("warming is not unhealthy and never a blocker", () => {
    const h = buildHealthStatus({ ...base, dbState: "warming" });
    expect(h.warming).toBe(true);
    expect(h.dbHealthy).toBe(false);
    expect(h.degraded).toBe(false);
    expect(h.ok).toBe(true);
    expect(h.blockers).not.toContain("database-unhealthy");
  });
  it("down is degraded and blocks; ok is healthy", () => {
    const down = buildHealthStatus({ ...base, dbState: "down" });
    expect(down.degraded).toBe(true);
    expect(down.ok).toBe(false);
    expect(down.blockers).toContain("database-unhealthy");
    const ok = buildHealthStatus({ ...base, dbState: "ok" });
    expect(ok.dbHealthy).toBe(true);
    expect(ok.ok).toBe(true);
  });
  it("orders route refuses only when dbState is down", () => {
    const orders = read("src/app/api/orders/route.ts");
    expect(orders).toContain('dbState === "down"');
    expect(orders).not.toContain("!(await pingCatalogue())");
  });
});

describe("useBackend logic: unknown is never not-configured", () => {
  it("parses health payloads into the five states", () => {
    expect(parseBackendHealth(null).status).toBe("unknown");
    expect(parseBackendHealth({}).status).toBe("unknown");
    expect(parseBackendHealth("nope").status).toBe("unknown");
    expect(parseBackendHealth({ dbConfigured: false }).status).toBe("not-configured");
    expect(parseBackendHealth({ dbConfigured: true, dbState: "ok" }).status).toBe("ready");
    expect(parseBackendHealth({ dbConfigured: true, dbState: "warming" }).status).toBe("warming");
    const down = parseBackendHealth({ dbConfigured: true, dbState: "down" });
    expect(down.status).toBe("down");
    expect(down.dbDegraded).toBe(true);
    // Warming never marks degraded (ordering stays open).
    expect(parseBackendHealth({ dbConfigured: true, dbState: "warming" }).dbDegraded).toBe(false);
  });
  it("caches only definitive answers; retries unknown/warming/down", () => {
    for (const status of ["ready", "not-configured"] as const)
      expect(shouldCacheBackend(parseBackendHealth(
        status === "ready" ? { dbConfigured: true, dbState: "ok" } : { dbConfigured: false },
      ))).toBe(true);
    for (const info of [
      parseBackendHealth(null),
      parseBackendHealth({ dbConfigured: true, dbState: "warming" }),
      parseBackendHealth({ dbConfigured: true, dbState: "down" }),
    ]) expect(shouldCacheBackend(info)).toBe(false);
    expect(backendRetryDelayMs("unknown", 0)).not.toBeNull();
    expect(backendRetryDelayMs("warming", 0)).not.toBeNull();
    expect(backendRetryDelayMs("unknown", 99)).toBeNull();
    expect(backendRetryDelayMs("ready", 0)).toBeNull();
  });
  it("hook exposes refresh and never caches a failed fetch as not-configured", () => {
    const hook = read("src/components/use-backend.ts");
    expect(hook).toContain("refresh");
    expect(hook).toContain("UNKNOWN_BACKEND");
    expect(hook).not.toContain("dbConfigured: false, clerkConfigured: false, dbDegraded: false };");
  });
});

describe("demo gate: production never creates a demo order", () => {
  it("demo only outside production with a definitive not-configured", () => {
    expect(canCreateDemoOrder({ status: "not-configured", isProduction: false })).toBe(true);
    for (const status of ["unknown", "warming", "down", "ready", "not-configured"] as const)
      expect(canCreateDemoOrder({ status, isProduction: true })).toBe(false);
    for (const status of ["unknown", "warming", "down", "ready"] as const)
      expect(canCreateDemoOrder({ status, isProduction: false })).toBe(false);
  });
  it("checkout mode: warming orders for real, unknown/down/prod-no-db block", () => {
    expect(checkoutMode({ status: "ready", isProduction: true })).toBe("real");
    expect(checkoutMode({ status: "warming", isProduction: true })).toBe("real");
    expect(checkoutMode({ status: "unknown", isProduction: true })).toBe("blocked");
    expect(checkoutMode({ status: "down", isProduction: true })).toBe("blocked");
    expect(checkoutMode({ status: "not-configured", isProduction: true })).toBe("blocked");
    expect(checkoutMode({ status: "not-configured", isProduction: false })).toBe("demo");
  });
  it("submit label never says demo in production, in any state", () => {
    for (const status of ["unknown", "warming", "down", "ready", "not-configured"] as const)
      for (const loading of [true, false]) {
        const label = checkoutSubmitLabel({
          status, isProduction: true, placing: false, payMethod: "cod", loading,
        });
        expect(label.toLowerCase()).not.toContain("demo");
      }
    expect(checkoutSubmitLabel({
      status: "not-configured", isProduction: false,
      placing: false, payMethod: "cod", loading: false,
    })).toBe("Create Demo Order");
  });
  it("checkout page guards loading/unknown, offers retry, gates demo creation", () => {
    const page = read("src/app/checkout/page.tsx");
    expect(page).toContain("canCreateDemoOrder");
    expect(page).toContain("backend.refresh()");
    expect(page).toContain("Retry");
    expect(page).toContain('backend.status === "unknown"');
    expect(page).toContain("checkoutSubmitLabel");
  });
});
