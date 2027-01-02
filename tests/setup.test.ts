import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  buildNotificationRecheck, derivePriceSnapshot, envStatus,
  envStatusSummary, isEditableSetupKey, parseSetupValues,
  priceConfirmation, siteWithSetup, validateSetupValue,
  EMPTY_SETUP_VALUES,
} from "@/lib/setup";
import { buildPolicies } from "@/lib/policies";
import { Bill } from "@/components/bill";
import type { RealOrder } from "@/lib/orders-shared";

const read = (p: string) => readFileSync(p, "utf8");

describe("Track A env status (booleans only)", () => {
  it("reports configured/missing without leaking values", () => {
    const status = envStatus({
      DATABASE_URL: "postgres://secret-host/db",
      MIN_ORDER_TOTAL: "987654",
      ADMIN_EMAILS: "  ",
    });
    const byName = new Map(status.map((s) => [s.name, s]));
    expect(byName.get("DATABASE_URL")?.configured).toBe(true);
    expect(byName.get("MIN_ORDER_TOTAL")?.configured).toBe(true);
    expect(byName.get("ADMIN_EMAILS")?.configured).toBe(false);
    expect(byName.get("CLERK_SECRET_KEY")?.configured).toBe(false);
    const json = JSON.stringify(status);
    expect(json).not.toContain("secret-host");
    expect(json).not.toContain("987654");
    for (const s of status) {
      expect(s.setWhere).toContain("Vercel");
      expect(s.obtainFrom.length).toBeGreaterThan(0);
      expect(Object.keys(s)).not.toContain("value");
    }
  });
  it("covers every env name in .env.example and code-only flags", () => {
    const example = read(".env.example");
    const names = [...example.matchAll(/^([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]);
    const catalogued = new Set(envStatus({}).map((s) => s.name));
    for (const n of names) expect(catalogued.has(n), n).toBe(true);
    expect(catalogued.has("MIN_ORDER_TOTAL")).toBe(true);
    expect(catalogued.has("REQUIRE_LOGIN_AT_CHECKOUT")).toBe(true);
    expect(example).toContain("MIN_ORDER_TOTAL=\n");
    expect(example).toContain("REQUIRE_LOGIN_AT_CHECKOUT=\n");
  });
  it("summary names required-missing only", () => {
    const summary = envStatusSummary(envStatus({}));
    expect(summary.requiredMissing).toContain("DATABASE_URL");
    expect(summary.requiredMissing).toContain("CLERK_SECRET_KEY");
    expect(summary.requiredMissing).not.toContain("MIN_ORDER_TOTAL");
  });
});

describe("Track B setup values", () => {
  it("parses typed values; invalid/unknown stay empty", () => {
    const v = parseSetupValues({
      support_hours: " Sun–Fri 9–6 ",
      food_licence_no: "LIC-9",
      return_window_hours: "48",
      refund_working_days: "0",
      prices_snapshot: "not json",
      hacker_key: "x",
    });
    expect(v.supportHours).toBe("Sun–Fri 9–6");
    expect(v.foodLicenceNo).toBe("LIC-9");
    expect(v.returnWindowHours).toBe(48);
    expect(v.refundWorkingDays).toBeNull();
    expect(v.pricesSnapshot).toBeNull();
    expect(parseSetupValues({})).toEqual(EMPTY_SETUP_VALUES);
  });
  it("validates owner input, empty clears, system keys not editable", () => {
    expect(validateSetupValue("support_hours", " 9-6 ")).toEqual({ ok: true, value: "9-6" });
    expect(validateSetupValue("support_hours", "")).toEqual({ ok: true, value: "" });
    expect(validateSetupValue("return_window_hours", "48")).toEqual({ ok: true, value: "48" });
    expect(validateSetupValue("return_window_hours", "0").ok).toBe(false);
    expect(validateSetupValue("refund_working_days", "2.5").ok).toBe(false);
    expect(validateSetupValue("prices_snapshot", "[]").ok).toBe(false);
    expect(isEditableSetupKey("prices_confirmed_at")).toBe(false);
    expect(isEditableSetupKey("DATABASE_URL")).toBe(false);
  });
  it("siteWithSetup applies licence/hours, empty keeps SITE", () => {
    const empty = siteWithSetup(EMPTY_SETUP_VALUES);
    expect(empty.foodLicenceNo).toBe("");
    expect(empty.supportHours).toBe("");
    const set = siteWithSetup({ ...EMPTY_SETUP_VALUES, foodLicenceNo: "L1", supportHours: "9-6" });
    expect(set.foodLicenceNo).toBe("L1");
    expect(set.supportHours).toBe("9-6");
  });
  it("migration + db.ts mirror, no seed, no credentials", () => {
    const migration = read("migrations/0012_setup_values.sql");
    const db = read("src/lib/server/db.ts");
    for (const src of [migration, db]) {
      expect(src).toContain("CREATE TABLE IF NOT EXISTS setup_values");
      expect(src).toContain("'support_hours', 'food_licence_no'");
      expect(src).toContain("'prices_snapshot', 'prices_confirmed_at', 'policies_approved_at'");
    }
    expect(migration).not.toMatch(/INSERT INTO setup_values/);
    expect(migration.toLowerCase()).not.toContain("api_key");
  });
  it("admin API is gated, audited, rejects non-editable keys", () => {
    const route = read("src/app/api/admin/setup/route.ts");
    expect(route).toContain("requireAdmin");
    expect(route).toContain("isEditableSetupKey");
    expect(route).toContain("deactivate-demo10");
    const server = read("src/lib/server/setup.ts");
    expect(server).toContain("auditLog");
    expect(server).toContain("setup.set");
    expect(server).toContain("coupon.deactivate-demo10");
    expect(existsSync("src/app/(clerk)/admin/setup/page.tsx")).toBe(true);
    expect(read("src/lib/admin-nav.ts")).toContain('"/admin/setup"');
  });
});

describe("prices snapshot derived from catalogue", () => {
  const products = [
    { slug: "b-500g", name: "B", weightGrams: 500, pricePaisa: 95000 },
    { slug: "a-250g", name: "A", weightGrams: 250, pricePaisa: 47500 },
  ];
  it("derives sorted snapshot; confirmation goes stale on change", () => {
    const snapshot = derivePriceSnapshot(products);
    expect(snapshot.map((s) => s.slug)).toEqual(["a-250g", "b-500g"]);
    const values = { ...EMPTY_SETUP_VALUES, pricesSnapshot: snapshot,
      pricesConfirmedAt: "2027-01-02T00:00:00.000Z" };
    expect(priceConfirmation(values, snapshot).state).toBe("confirmed");
    const changed = derivePriceSnapshot(
      products.map((p) => p.slug === "a-250g" ? { ...p, pricePaisa: 50000 } : p));
    const stale = priceConfirmation(values, changed);
    expect(stale.state).toBe("stale");
    if (stale.state === "stale") expect(stale.changed).toEqual(["a-250g"]);
    expect(priceConfirmation(EMPTY_SETUP_VALUES, snapshot).state).toBe("unconfirmed");
  });
});

describe("policy values empty-hide", () => {
  const returnsText = (v: Parameters<typeof buildPolicies>[0]) =>
    buildPolicies(v).returns.sections.map((s) => s.body.join(" ")).join(" ");
  it("no numbers until owner sets them", () => {
    const text = returnsText({ returnWindowHours: null, refundWorkingDays: null });
    expect(text).not.toContain("48 hours");
    expect(text).not.toContain("5 working days");
    expect(text).toContain("as soon as you can");
  });
  it("owner numbers render exactly", () => {
    const text = returnsText({ returnWindowHours: 72, refundWorkingDays: 3 });
    expect(text).toContain("within 72 hours");
    expect(text).toContain("within 3 working days");
  });
  it("storefront pages read setup values", () => {
    for (const f of ["src/app/returns/page.tsx", "src/components/footer.tsx",
      "src/app/contact/page.tsx", "src/components/policy-page.tsx",
      "src/app/products/[slug]/page.tsx", "src/lib/server/support-context.ts"])
      expect(read(f), f).toContain("getSetupValues");
  });
});

describe("bill setup values", () => {
  const order = {
    id: "PKL-123386", clerkUserId: null, customerName: "Test", phone: "9800000000",
    email: "", province: "Koshi", district: "Sunsari", municipality: "Inaruwa",
    ward: "", city: "", locality: "", address: "Main road", instructions: "",
    items: [{ productId: "p1", slug: "x-250g", name: "Pickloo",
      weightGrams: 250, unitPricePaisa: 47500, quantity: 1 }],
    subtotalPaisa: 47500, discountPaisa: 0, couponCode: "",
    deliveryPaisa: 0, deliveryFeeStatus: "free", deliveryAreaName: "Inaruwa",
    totalPaisa: 47500, status: "pending", paymentMethod: "cod",
    paymentStatus: "pending", notes: "", history: [],
    createdAt: "2026-12-28T10:00:00.000Z", updatedAt: "2026-12-28T10:00:00.000Z",
  } as unknown as RealOrder;
  it("licence/hours hidden when empty, shown when set", () => {
    const empty = renderToStaticMarkup(createElement(Bill, { order }));
    expect(empty).not.toContain("Food licence");
    expect(empty).not.toContain("Support hours");
    const set = renderToStaticMarkup(createElement(Bill, {
      order, foodLicenceNo: "LIC-9", supportHours: "Sun–Fri 9–6",
    }));
    expect(set).toContain("Food licence no. LIC-9");
    expect(set).toContain("Support hours: Sun–Fri 9–6");
  });
});

describe("readiness kinds + notifications recheck", () => {
  it("every readiness item carries a kind; summary is returned", () => {
    const s = read("src/lib/server/readiness.ts");
    const labels = [...s.matchAll(/label: "/g)].length;
    const kinds = [...s.matchAll(/kind: "(env|setup|data|owner)"/g)].length;
    expect(kinds).toBeGreaterThanOrEqual(labels - 1);
    expect(s).toContain("byKind");
    expect(s).toContain("notifications");
    expect(read("src/app/(clerk)/admin/launch/page.tsx")).toContain("KIND_GROUPS");
  });
  it("recheck summary: booleans, missing names, recipients, last attempt", () => {
    const r = buildNotificationRecheck({
      configured: { email: false, telegram: true, whatsapp: false },
      missing: { email: ["RESEND_API_KEY"], telegram: [], whatsapp: ["WHATSAPP_TOKEN"] },
      enabledRecipients: { email: 1, whatsapp: 2 },
      lastAttempts: [{ kind: "owner-telegram", status: "sent", detail: "",
        createdAt: "2027-01-02T00:00:00.000Z" }],
      now: new Date("2027-01-02T01:00:00.000Z"),
    });
    expect(r.anyConfigured).toBe(true);
    expect(r.inAppAlwaysOn).toBe(true);
    expect(r.channels[0]).toMatchObject({ channel: "email", configured: false,
      missing: ["RESEND_API_KEY"], enabledRecipients: 1, lastAttempt: null });
    expect(r.channels[1].lastAttempt?.status).toBe("sent");
    expect(r.channels[1].enabledRecipients).toBeNull();
    expect(JSON.stringify(r)).not.toContain("token-value");
  });
  it("DEMO10 deactivation is explicit admin action, never bootstrap", () => {
    const db = read("src/lib/server/db.ts");
    expect(db).not.toMatch(/UPDATE coupons SET is_active = false/);
    const server = read("src/lib/server/setup.ts");
    expect(server).toContain("WHERE code = 'DEMO10' AND is_active");
    expect(read("src/app/(clerk)/admin/setup/page.tsx"))
      .toContain("Deactivate DEMO10");
  });
});
