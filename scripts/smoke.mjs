#!/usr/bin/env node
/**
 * PICKLOO E2E smoke (read-only, no orders placed, no auth needed).
 * Usage: node scripts/smoke.mjs [baseUrl]
 * Default base: https://pickloo.vercel.app
 * Checks: health, products, sitemap/robots domain, protected page
 * redirects, unauthenticated API denial, security headers.
 * Exit code 1 if any check fails.
 */
const base = (process.argv[2] ?? "https://pickloo.vercel.app").replace(/\/+$/, "");
let failures = 0;

function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

async function get(path, opts = {}) {
  const res = await fetch(`${base}${path}`, { redirect: "manual", ...opts });
  const text = await res.text().catch(() => "");
  return { res, text };
}

const health = await get("/api/health");
let healthJson = {};
try { healthJson = JSON.parse(health.text); } catch { /* reported below */ }
check("GET /api/health 200", health.res.status === 200, `status ${health.res.status}`);
check("health dbConfigured (expected true in prod; false = local no-env)",
  healthJson.dbConfigured === true || !base.includes("pickloo.vercel.app"),
  JSON.stringify(healthJson));
check("health siteUrl not localhost",
  typeof healthJson.siteUrl === "string" && !healthJson.siteUrl.includes("localhost"),
  String(healthJson.siteUrl));

const home = await get("/");
check("GET / 200", home.res.status === 200, `status ${home.res.status}`);
check("security header x-content-type-options",
  home.res.headers.get("x-content-type-options") === "nosniff",
  home.res.headers.get("x-content-type-options") ?? "missing");
check("security header referrer-policy",
  Boolean(home.res.headers.get("referrer-policy")),
  home.res.headers.get("referrer-policy") ?? "missing");
check("CSP present (enforcing or report-only)",
  Boolean(home.res.headers.get("content-security-policy") ??
    home.res.headers.get("content-security-policy-report-only")));

const products = await get("/api/products");
let productList = [];
try {
  const parsed = JSON.parse(products.text);
  productList = Array.isArray(parsed) ? parsed : parsed.products ?? [];
} catch { /* reported below */ }
check("GET /api/products 200 with products",
  products.res.status === 200 && productList.length > 0,
  `status ${products.res.status}, count ${productList.length}`);

for (const path of ["/sitemap.xml", "/robots.txt"]) {
  const { res, text } = await get(path);
  check(`GET ${path} 200, no localhost`, res.status === 200 && !text.includes("localhost"),
    `status ${res.status}`);
}

for (const path of ["/account", "/admin", "/staff", "/support", "/inventory", "/delivery-dashboard", "/finance"]) {
  const { res } = await get(path);
  const location = res.headers.get("location") ?? "";
  // Without Clerk keys (local no-env) protected pages render the labelled
  // demo fallback instead of redirecting; APIs still fail closed.
  const ok = healthJson.clerkConfigured
    ? [301, 302, 307, 308].includes(res.status) && /\/login/.test(location)
    : res.status === 200;
  check(`GET ${path} ${healthJson.clerkConfigured ? "redirects to login when signed out" : "renders demo fallback (no Clerk keys)"}`,
    ok, `status ${res.status} -> ${location || "none"}`);
}

for (const path of [
  "/api/admin/orders", "/api/admin/products", "/api/staff/orders",
  "/api/support-desk/tickets", "/api/inventory", "/api/delivery",
  "/api/finance", "/api/admin/staff", "/api/admin/shipping/areas",
]) {
  const { res } = await get(path);
  // 503 = DB not configured locally (fail-closed guard), also a denial.
  check(`GET ${path} unauthenticated denied`,
    [401, 403, 503].includes(res.status), `status ${res.status}`);
}

// /delivery is the PUBLIC delivery-areas page (Prompt 15); the staff
// dashboard moved to /delivery-dashboard (protected, checked above).
const delivery = await get("/delivery");
check("GET /delivery public 200 (delivery areas & fees)",
  delivery.res.status === 200, `status ${delivery.res.status}`);
check("GET /delivery shows delivery areas heading",
  /Delivery Areas/i.test(delivery.text));

const shop = await get("/shop?q=500g");
check("GET /shop?q=500g 200", shop.res.status === 200, `status ${shop.res.status}`);

console.log(failures === 0 ? "\nAll smoke checks passed." : `\n${failures} smoke check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
