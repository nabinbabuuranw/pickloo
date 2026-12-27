import { afterEach, describe, expect, it, vi } from "vitest";
import { serverError } from "@/lib/server/http";
import { buildHealthStatus } from "@/lib/health";
import {
  buildOrdersWhere, formatOrderAge, parseOrdersQuery,
} from "@/lib/orders-query";
import { diffRecords } from "@/lib/audit-diff";
import { parsePeriod, periodRange, startOfNepalDay } from "@/lib/periods";
import { adminGuardDecision } from "@/lib/admin-guard";
import { hasClerkSessionCookie } from "@/lib/clerk";

/** PROMPT 7 pins: error non-leak, honest health, triage query, audit diff. */

describe("serverError", () => {
  afterEach(() => vi.restoreAllMocks());
  it("returns generic message + correlationId, logs the real error", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("connect ECONNREFUSED postgres://user:pass@host/db");
    const res = serverError(secret);
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("Something went wrong. Please try again.");
    expect(body.error).not.toContain("postgres");
    expect(typeof body.correlationId).toBe("string");
    expect(body.correlationId.length).toBeGreaterThan(10);
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining(body.correlationId), secret);
  });
  it("handles non-Error values without leaking them", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const body = await serverError("raw string failure").json();
    expect(body.error).not.toContain("raw string");
  });
});

describe("health status", () => {
  const base = {
    clerkConfigured: true, ownerEmailConfigured: false,
    siteUrl: "https://pickloo.vercel.app",
  };
  it("configured + ping ok + catalogue fine = healthy, not degraded", () => {
    const h = buildHealthStatus({ ...base, dbConfigured: true, dbPingOk: true, catalogueDegraded: false });
    expect(h).toMatchObject({ ok: true, dbHealthy: true, degraded: false });
  });
  it("configured but ping fails = degraded, dbHealthy false", () => {
    const h = buildHealthStatus({ ...base, dbConfigured: true, dbPingOk: false, catalogueDegraded: false });
    expect(h).toMatchObject({ ok: false, dbHealthy: false, degraded: true });
  });
  it("catalogue fallback = degraded even when ping ok", () => {
    const h = buildHealthStatus({ ...base, dbConfigured: true, dbPingOk: true, catalogueDegraded: true });
    expect(h.degraded).toBe(true);
    expect(h.catalogueDegraded).toBe(true);
  });
  it("unconfigured DB is demo mode, not a fault, but dbHealthy false", () => {
    const h = buildHealthStatus({ ...base, dbConfigured: false, dbPingOk: null, catalogueDegraded: false });
    expect(h).toMatchObject({ dbConfigured: false, dbHealthy: false, degraded: false });
  });
});

describe("periods (Nepal time)", () => {
  // 2026-12-27 19:45 NPT = 14:00 UTC.
  const now = new Date("2026-12-27T14:00:00Z");
  it("today starts at Nepal midnight (18:15 UTC previous day)", () => {
    expect(startOfNepalDay(now).toISOString()).toBe("2026-12-26T18:15:00.000Z");
    const r = periodRange("today", now);
    expect(r.from?.toISOString()).toBe("2026-12-26T18:15:00.000Z");
    expect(r.to?.toISOString()).toBe("2026-12-27T18:15:00.000Z");
  });
  it("7d/30d include today plus previous Nepal days; all is unbounded", () => {
    expect(periodRange("7d", now).from?.toISOString()).toBe("2026-12-20T18:15:00.000Z");
    expect(periodRange("30d", now).from?.toISOString()).toBe("2026-11-27T18:15:00.000Z");
    expect(periodRange("all", now)).toEqual({ from: null, to: null });
  });
  it("parsePeriod defaults and rejects junk", () => {
    expect(parsePeriod(null)).toBe("today");
    expect(parsePeriod("bogus", "all")).toBe("all");
    expect(parsePeriod("7d")).toBe("7d");
  });
});

describe("orders triage query", () => {
  it("multi-status, period, search, pagination parse + clamp", () => {
    const q = parseOrdersQuery(new URLSearchParams(
      "status=pending,confirmed&status=packed&period=today&search=PKL-1&page=2&pageSize=500"));
    expect(q.statuses).toEqual(["pending", "confirmed", "packed"]);
    expect(q.period).toBe("today");
    expect(q.search).toBe("PKL-1");
    expect(q.page).toBe(2);
    expect(q.pageSize).toBe(100);
    expect(q.sort).toBe("oldest");
    expect(q.from).not.toBeNull();
  });
  it("invalid statuses dropped; defaults are safe", () => {
    const q = parseOrdersQuery(new URLSearchParams("status=hacked,,pending&page=-3"));
    expect(q.statuses).toEqual(["pending"]);
    expect(q.page).toBe(1);
    expect(q.pageSize).toBe(20);
  });
  it("explicit from/to Nepal dates override period, to is end-of-day exclusive", () => {
    const q = parseOrdersQuery(new URLSearchParams(
      "period=30d&from=2026-12-01&to=2026-12-02"));
    expect(q.from?.toISOString()).toBe("2026-11-30T18:15:00.000Z");
    expect(q.to?.toISOString()).toBe("2026-12-02T18:15:00.000Z");
  });
  it("where builder binds values, never interpolates search", () => {
    const q = parseOrdersQuery(new URLSearchParams(
      "status=pending,confirmed&period=7d&search=%25_%27%3B DROP"));
    const { where, values } = buildOrdersWhere(q);
    expect(where).toContain("status = ANY($1::text[])");
    expect(where).not.toContain("DROP");
    expect(values[0]).toEqual(["pending", "confirmed"]);
    expect(String(values[values.length - 1])).toContain("\\%\\_");
  });
  it("age formatting", () => {
    const now = new Date("2026-12-27T12:00:00Z");
    expect(formatOrderAge("2026-12-27T11:59:30Z", now)).toBe("just now");
    expect(formatOrderAge("2026-12-27T11:35:00Z", now)).toBe("25m old");
    expect(formatOrderAge("2026-12-27T08:40:00Z", now)).toBe("3h 20m old");
    expect(formatOrderAge("2026-12-25T08:00:00Z", now)).toBe("2d 4h old");
  });
});

describe("audit diff", () => {
  it("only changed fields, volatile timestamps dropped", () => {
    const d = diffRecords(
      { price_paisa: 47500, stock: 5, updated_at: "a" },
      { price_paisa: 49500, stock: 5, updated_at: "b" },
    );
    expect(d.changedFields).toEqual(["price_paisa"]);
    expect(d.before).toEqual({ price_paisa: 47500 });
    expect(d.after).toEqual({ price_paisa: 49500 });
  });
  it("no change = null before/after", () => {
    const d = diffRecords({ status: "pending" }, { status: "pending" });
    expect(d).toEqual({ before: null, after: null, changedFields: [] });
  });
  it("creation snapshot and long-string truncation", () => {
    const d = diffRecords(null, { code: "X", body: "y".repeat(900) });
    expect(d.before).toBeNull();
    expect(String(d.after?.body).length).toBeLessThan(510);
  });
});

describe("admin guard + clerk lazy cookie check", () => {
  it("login always allowed; demo mode allowed", () => {
    expect(adminGuardDecision({ pathname: "/admin/login", clerkConfigured: true, hasActor: false, role: null })).toBe("allow");
    expect(adminGuardDecision({ pathname: "/admin/orders", clerkConfigured: false, hasActor: false, role: null })).toBe("allow");
  });
  it("no actor redirects; non-admin denied; super_admin allowed", () => {
    expect(adminGuardDecision({ pathname: "/admin", clerkConfigured: true, hasActor: false, role: null })).toBe("redirect-login");
    expect(adminGuardDecision({ pathname: "/admin", clerkConfigured: true, hasActor: true, role: null })).toBe("denied");
    expect(adminGuardDecision({ pathname: "/admin", clerkConfigured: true, hasActor: true, role: "staff" })).toBe("denied");
    expect(adminGuardDecision({ pathname: "/admin", clerkConfigured: true, hasActor: true, role: "super_admin" })).toBe("allow");
  });
  it("session cookie detection", () => {
    expect(hasClerkSessionCookie("")).toBe(false);
    expect(hasClerkSessionCookie("__client_uat=0")).toBe(false);
    expect(hasClerkSessionCookie("__client_uat=1766830000")).toBe(true);
    expect(hasClerkSessionCookie("a=1; __session=abc")).toBe(true);
  });
});
