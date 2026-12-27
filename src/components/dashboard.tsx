"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useDemo } from "./demo-provider";
import { LogoMark, Wordmark } from "./brand";
import { can, ROLES, ROLE_LABELS, type Permission, type Role } from "@/lib/demo-db";

export const ACCOUNT_NAV = [
  ["/account", "Overview"], ["/account/profile", "Profile"], ["/account/orders", "Orders"],
  ["/account/addresses", "Addresses"], ["/account/wishlist", "Wishlist"],
  ["/account/reviews", "Reviews"], ["/account/payments", "Payments"],
  ["/account/notifications", "Notifications"], ["/account/support", "Support"],
  ["/account/settings", "Settings"],
] as const;

export const ADMIN_NAV: [string, string, Permission | null][] = [
  ["/admin", "Overview", null], ["/admin/launch", "Launch Readiness", null], ["/admin/products", "Products", "products:write"],
  ["/admin/categories", "Categories", "categories:write"], ["/admin/inventory", "Inventory", "inventory:write"],
  ["/admin/orders", "Orders", "orders:read"], ["/admin/customers", "Customers", "customers:read"],
  ["/admin/payments", "Payments", "payments:read"], ["/admin/refunds", "Refunds", "refunds:write"],
  ["/admin/coupons", "Coupons", "coupons:write"], ["/admin/promotions", "Promotions", "promotions:write"],
  ["/admin/reviews", "Reviews", "reviews:moderate"], ["/admin/delivery", "Delivery", "delivery:write"],
  ["/admin/support", "Support", "support:write"], ["/admin/returns", "Returns", "returns:write"],
  ["/admin/banners", "Banners", "banners:write"], ["/admin/pages", "Pages & FAQ", "pages:write"],
  ["/admin/staff", "Staff", "staff:read"], ["/admin/roles", "Roles", "roles:read"],
  ["/admin/reports", "Reports", "reports:read"], ["/admin/analytics", "Analytics", "analytics:read"],
  ["/admin/content", "Content", "content:write"], ["/admin/notifications", "Notifications", "notifications:read"],
  ["/admin/settings", "Settings", "settings:write"], ["/admin/audit-logs", "Audit Logs", "audit:read"],
];

/* Phase 3 admin: grouped navigation. Order/hrefs/permissions unchanged. */
const ADMIN_GROUPS: { label: string; hrefs: string[] }[] = [
  { label: "Dashboard", hrefs: ["/admin"] },
  { label: "Catalogue", hrefs: ["/admin/products", "/admin/categories", "/admin/inventory"] },
  { label: "Sales", hrefs: ["/admin/orders", "/admin/customers", "/admin/payments", "/admin/refunds", "/admin/returns"] },
  { label: "Marketing", hrefs: ["/admin/coupons", "/admin/promotions", "/admin/reviews", "/admin/banners", "/admin/pages", "/admin/content"] },
  { label: "Operations", hrefs: ["/admin/delivery", "/admin/support", "/admin/notifications"] },
  { label: "System", hrefs: ["/admin/launch", "/admin/staff", "/admin/roles", "/admin/reports", "/admin/analytics", "/admin/settings", "/admin/audit-logs"] },
];

/* Minimal original SVG icon set (stroke, currentColor) — no emoji icons. */
const ICON_PATHS: Record<string, string> = {
  "/admin": "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  "/admin/products": "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12L4 7.5M12 12v9",
  "/admin/categories": "M4 4h7l9 9-7 7-9-9zM8 8h.01",
  "/admin/inventory": "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  "/admin/orders": "M4 5h2l2.5 11h9L20 8H7M10 20h.01M17 20h.01",
  "/admin/customers": "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a4 4 0 0 1 0 7M21 21c0-2.8-1.9-5.1-4.5-5.8",
  "/admin/payments": "M3 6h18v12H3zM3 10h18M7 15h4",
  "/admin/refunds": "M9 14L4 9l5-5M4 9h9a7 7 0 0 1 0 14h-3",
  "/admin/coupons": "M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2.5 2.5 0 0 0 0 5v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1a2.5 2.5 0 0 0 0-5zM13 6v2M13 11v2M13 16v2",
  "/admin/promotions": "M4 11v3l11 5V6L4 11zM7 14v5a2 2 0 0 0 4 0v-3.5M18 9a4 4 0 0 1 0 7",
  "/admin/reviews": "M12 4l2.3 4.9 5.4.7-4 3.7 1.1 5.3L12 16l-4.8 2.6 1.1-5.3-4-3.7 5.4-.7z",
  "/admin/delivery": "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  "/admin/support": "M4 5h16v11H9l-5 4zM8 9h8M8 12.5h5",
  "/admin/returns": "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-2",
  "/admin/banners": "M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4M9 9h.01",
  "/admin/pages": "M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5",
  "/admin/staff": "M12 4l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7zM9.5 12l2 2 3.5-4",
  "/admin/roles": "M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6zM12 15.5h.01",
  "/admin/reports": "M5 20V10M12 20V4M19 20v-7M3 20h18",
  "/admin/analytics": "M4 19L9 12l4 3 7-9M15 6h5v5",
  "/admin/content": "M5 4h14v16H5zM9 8h6M9 12h6M9 16h4",
  "/admin/notifications": "M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15zM10 21a2 2 0 0 0 4 0",
  "/admin/settings": "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1",
  "/admin/audit-logs": "M6 4h13M6 9h13M6 14h9M6 19h11M3 4h.01M3 9h.01M3 14h.01M3 19h.01",
};
function NavIcon({ href }: { href: string }) {
  const d = ICON_PATHS[href] ?? "M5 12h14";
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
function LockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="ml-auto h-3.5 w-3.5 shrink-0 opacity-70"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6z" />
    </svg>
  );
}

export function DemoBanner() {
  return (
    <div className="mb-6 flex gap-3 rounded-2xl border border-warning-border border-l-4 border-l-warning bg-warning-soft px-5 py-3.5 text-sm text-warning" role="note">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M12 4L2.5 20h19zM12 10v4M12 17.5h.01" />
      </svg>
      <p>
        <strong>Demo data — Supabase not yet connected.</strong> Everything here is local seed/demo
        data in your browser (Demo Customer, DEMO- orders). No real customers, orders, revenue or
        payments. Real authorization will be enforced by Supabase RLS + server checks later;
        demo role permissions below are UI-logic only.
      </p>
    </div>
  );
}

export function RoleSwitcher() {
  const { role, setRole } = useDemo();
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      Demo role
      <select aria-label="Demo role switcher" value={role}
        onChange={(e) => setRole(e.target.value as Role)}
        className="min-h-11 rounded-full border border-charcoal/25 bg-white px-3 py-1.5 text-sm focus:outline-2 focus:outline-primary-dark">
        {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
      </select>
    </label>
  );
}

export function DashboardShell({ kind, title, children, real = false }: {
  kind: "account" | "admin"; title: string; children: ReactNode;
  /** Real backend (DATABASE_URL) mode: hide demo banner/role switcher. */
  real?: boolean;
}) {
  const pathname = usePathname();
  const { role, resetDemo } = useDemo();
  const [open, setOpen] = useState(false);
  const isAdmin = kind === "admin";
  const items = isAdmin
    ? ADMIN_NAV.map(([href, label, perm]) => ({ href, label, allowed: real || !perm || can(role, perm) }))
    : ACCOUNT_NAV.map(([href, label]) => ({ href, label, allowed: true }));
  const byHref = new Map(items.map((i) => [i.href, i]));
  const current = items.find((i) => pathname === i.href)
    ?? items.filter((i) => i.href !== "/admin" && i.href !== "/account" && pathname.startsWith(i.href))
      .sort((a, b) => b.href.length - a.href.length)[0];
  const isActive = (href: string) =>
    pathname === href || (href !== "/account" && href !== "/admin" && pathname.startsWith(href));

  const navLink = (item: { href: string; label: string; allowed: boolean }) => {
    const active = isActive(item.href);
    if (isAdmin) {
      return (
        <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
          onClick={() => setOpen(false)}
          className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-secondary-light ${
            active
              ? "bg-primary-dark text-white before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:rounded-full before:bg-secondary-light"
              : "text-white/75 hover:bg-white/10 hover:text-white"}`}>
          <NavIcon href={item.href} />
          <span>{item.label}</span>
          {!item.allowed && <><LockIcon /><span className="sr-only">(no access for current demo role)</span></>}
        </Link>
      );
    }
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
        onClick={() => setOpen(false)}
        className={`flex min-h-11 items-center rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary-dark ${
          active ? "bg-primary-dark text-white" : "text-charcoal hover:bg-warm"}`}>
        {item.label}
      </Link>
    );
  };

  return (
    <main className={`${isAdmin ? "admin-shell " : ""}mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10`}>
      {/* Topbar */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em]">
            <span className="text-secondary-dark">{isAdmin ? "PICKLOO Admin" : "PICKLOO Account"}</span>
            <span aria-hidden="true" className="text-charcoal/35">/</span>
            <span className="text-primary-dark">{current?.label ?? title}</span>
            {!real && <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] tracking-wider text-warning border border-warning-border">Demo</span>}
          </nav>
          <h1 className="mt-2 text-3xl font-bold text-charcoal sm:text-4xl">{title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!real && (<>
          <span className="hidden items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 text-xs font-semibold text-charcoal/70 md:inline-flex">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-secondary" />
            {ROLE_LABELS[role]}
          </span>
          <RoleSwitcher />
          </>)}
          {isAdmin && (
            <Link href="/" className="inline-flex min-h-11 items-center rounded-full border border-secondary-dark px-4 py-1.5 text-sm font-semibold text-secondary-dark transition-colors hover:bg-secondary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-secondary-dark">
              View store
            </Link>
          )}
          {!real && (
          <button type="button" onClick={() => { if (window.confirm("Reset all local demo data to seed?")) resetDemo(); }}
            className="min-h-11 rounded-full border border-charcoal/25 bg-white px-4 py-1.5 text-sm font-medium transition-colors hover:border-primary-dark hover:text-primary-dark">
            Reset demo data
          </button>
          )}
          <button type="button" aria-expanded={open} aria-controls="dashboard-nav" onClick={() => setOpen(!open)}
            className="min-h-11 rounded-full border border-charcoal/25 bg-white px-4 py-1.5 text-sm font-medium lg:hidden">
            {open ? "Hide menu" : "Menu"}
          </button>
        </div>
      </div>
      {!real && <DemoBanner />}
      <div className="grid items-start gap-6 lg:grid-cols-[248px_minmax(0,1fr)]">
        {isAdmin ? (
          <aside id="dashboard-nav"
            className={`${open ? "block" : "hidden"} overflow-hidden rounded-3xl bg-charcoal shadow-card lg:sticky lg:top-6 lg:block`}>
            <div className="border-b border-white/10 px-5 py-5">
<Wordmark tone="light" className="text-xl" />
              <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-secondary-light">
                {real ? "Admin console" : "Admin console · demo"}
              </p>
            </div>
            <nav aria-label="Admin" className="admin-nav-scroll max-h-[calc(100vh-220px)] overflow-y-auto p-3">
              {ADMIN_GROUPS.map((group) => (
                <div key={group.label} className="mb-4 last:mb-1">
                  <p className="px-3.5 pb-1.5 pt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
                    {group.label}
                  </p>
                  <div className="grid gap-0.5">
                    {group.hrefs.map((href) => { const item = byHref.get(href); return item ? navLink(item) : null; })}
                  </div>
                </div>
              ))}
            </nav>
            <div className="border-t border-white/10 px-5 py-4 text-xs leading-relaxed text-white/55">
              {real ? "Real orders are stored in the database. Admin access is allowlist-only." : "Local demo data only. Real orders arrive once the database is connected."}
            </div>
          </aside>
        ) : (
          <nav id="dashboard-nav" aria-label="Account"
            className={`${open ? "block" : "hidden"} rounded-3xl border border-line bg-white p-3 shadow-card lg:sticky lg:top-6 lg:block`}>
            <div className="px-3.5 pb-3 pt-2"><Wordmark className="text-lg" /><p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-secondary-dark">{real ? "My account" : "My account · demo"}</p></div>
            <div className="grid gap-0.5">{items.map(navLink)}</div>
          </nav>
        )}
        <section className="min-w-0">{children}</section>
      </div>
    </main>
  );
}

export function PermissionGate({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { role } = useDemo();
  if (can(role, permission)) return <>{children}</>;
  return (
    <div className="rounded-3xl border border-line bg-white p-8 text-center shadow-card sm:p-10" role="alert">
      <span aria-hidden="true" className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary-dark">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6z" />
        </svg>
      </span>
      <p className="text-xl font-bold">No access for demo role “{ROLE_LABELS[role]}”</p>
      <p className="mx-auto mt-2 max-w-xl text-sm text-charcoal/65">
        This area needs the <code>{permission}</code> permission. Switch the demo role above
        (e.g. Super Admin) to preview it. In production this is enforced server-side + Supabase RLS,
        never by the browser alone.
      </p>
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6 ${className}`}>
      {title && (
        <h2 className="mb-4 flex items-center gap-3 text-lg font-extrabold text-charcoal">
          <span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-primary" />
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}
export function Stat({ label, value, hint, accent = "red" }: {
  label: string; value: string; hint?: string; accent?: "red" | "green" | "charcoal";
}) {
  const bar = { red: "bg-primary", green: "bg-secondary", charcoal: "bg-charcoal" }[accent];
  return (
    <div className="relative overflow-hidden rounded-3xl border border-line bg-white p-5 shadow-card">
      <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${bar}`} />
      <p className="text-xs font-bold uppercase tracking-wide text-charcoal/55">{label}</p>
      <p className="mt-1.5 text-[1.7rem] font-extrabold leading-tight text-charcoal">{value}</p>
      {hint && <p className="mt-1 text-xs text-charcoal/55">{hint}</p>}
    </div>
  );
}
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "green" | "red" | "amber" }) {
  const tones = { neutral: "bg-charcoal/10 text-charcoal", green: "bg-success-soft text-success",
    red: "bg-error-soft text-error", amber: "bg-warning-soft text-warning" };
  const dots = { neutral: "bg-charcoal/50", green: "bg-secondary", red: "bg-primary", amber: "bg-warning-border" };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tones[tone]}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${dots[tone]}`} />
      {children}
    </span>
  );
}
export const btnPrimary = "inline-flex min-h-11 items-center justify-center rounded-full bg-primary-dark px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhost = "inline-flex min-h-11 items-center justify-center rounded-full border border-charcoal/25 bg-white px-4 py-2 text-sm font-semibold transition-colors hover:border-primary-dark hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-primary-dark disabled:cursor-not-allowed disabled:opacity-50";
export function Skeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading demo data">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="animate-pulse rounded-3xl border border-line bg-white p-5 shadow-card">
            <div className="h-3 w-1/2 rounded bg-charcoal/10" />
            <div className="mt-3 h-7 w-2/3 rounded bg-charcoal/10" />
            <div className="mt-2 h-3 w-3/4 rounded bg-charcoal/10" />
          </div>
        ))}
      </div>
      <div className="animate-pulse space-y-3 rounded-3xl border border-line bg-white p-6 shadow-card">
        <div className="h-5 w-1/3 rounded bg-charcoal/10" />
        <div className="h-4 w-full rounded bg-charcoal/10" />
        <div className="h-4 w-5/6 rounded bg-charcoal/10" />
        <div className="h-4 w-2/3 rounded bg-charcoal/10" />
      </div>
    </div>
  );
}
export function useHydratedDemo() {
  const demo = useDemo();
  return demo;
}
