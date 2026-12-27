"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  dashboardLinkForRole, isStaffRole, ROLE_LABELS, type StaffRole,
} from "@/lib/roles";

/**
 * Direct Admin Dashboard link for signed-in admin/staff only.
 * Role comes from the server (/api/me/role, RBAC + ADMIN_EMAILS);
 * regular customers get no link. The admin routes themselves stay
 * server-protected regardless of this link's visibility.
 */
export function useDashboardLink() {
  const [role, setRole] = useState<StaffRole | null>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/me/role")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (live && data && isStaffRole(data.role)) setRole(data.role);
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  return { role, link: dashboardLinkForRole(role) };
}

export function AdminDashboardCard() {
  const { role, link } = useDashboardLink();
  if (!link || !role) return null;
  return (
    <section className="rounded-2xl border border-charcoal/10 bg-charcoal-deep p-5 text-white shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-white/60">
            {ROLE_LABELS[role]} access
          </p>
          <h2 className="mt-1 text-xl font-bold">{link.label}</h2>
          <p className="mt-1 text-sm text-white/70">
            Orders, products, delivery zones, staff and store settings.
          </p>
        </div>
        <Link
          href={link.href}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Open {link.label}
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
