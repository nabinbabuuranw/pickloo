"use client";
import { RealStaffAdminPage } from "@/components/role-dashboards";
import { useBackend } from "@/components/use-backend";
import Link from "next/link";
import { useDemo } from "@/components/demo-provider";
import { Badge, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import {
  ALL_PERMISSIONS, ROLES, ROLE_LABELS, ROLE_PERMISSIONS, STAFF_ROLES, can,
} from "@/lib/demo-db";

const ROLE_DESCRIPTIONS: Record<string, string> = {
  super_admin: "Full access including settings and audit logs.",
  admin: "Store operations — everything except audit logs and store settings.",
  order_manager: "Orders, delivery, returns and refunds.",
  product_manager: "Products, categories, coupons, banners, pages and content.",
  customer_support: "Support tickets, customers and review moderation.",
  inventory_manager: "Stock levels, products and categories.",
};

function DemoRolesPage() {
  const { db, role } = useDemo();
  return (
    <DashboardShell kind="admin" title="Roles & Permissions (demo)">
      <PermissionGate permission="roles:read">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {STAFF_ROLES.map((r) => {
              const members = db.staff.filter((s) => s.role === r);
              return (
                <Card key={r}>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-extrabold text-charcoal">{ROLE_LABELS[r].replace(" (demo)", "")}</h2>
                    {role === r && <Badge tone="green">Current demo role</Badge>}
                  </div>
                  <p className="text-sm text-charcoal/65 mt-1">{ROLE_DESCRIPTIONS[r]}</p>
                  <p className="text-sm mt-3">
                    <strong>{ROLE_PERMISSIONS[r].length}</strong> of {ALL_PERMISSIONS.length} permissions
                    {" · "}<strong>{members.filter((m) => m.active).length}</strong> active demo staff
                  </p>
                  {members.length > 0 && (
                    <ul className="text-sm text-charcoal/65 mt-2 space-y-0.5">
                      {members.map((m) => <li key={m.id}>{m.name}{m.active ? "" : " (inactive)"}</li>)}
                    </ul>)}
                </Card>
              );
            })}
          </div>
          <Card title="Permission matrix (demo UI enforcement; real = Clerk + server checks + RLS)">
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[820px]">
                <thead><tr className="text-left border-b border-charcoal/15">
                  <th className="py-2 pr-3">Permission</th>
                  {ROLES.map((r) => <th key={r} className="px-2">{ROLE_LABELS[r].replace(" (demo)", "")}</th>)}
                </tr></thead>
                <tbody>{ALL_PERMISSIONS.map((perm) => (
                  <tr key={perm} className="border-b border-charcoal/10">
                    <td className="py-1.5 pr-3 font-mono">{perm}</td>
                    {ROLES.map((r) => (
                      <td key={r} className="px-2" aria-label={`${ROLE_LABELS[r]} ${can(r, perm) ? "has" : "lacks"} ${perm}`}>
                        {can(r, perm) ? "✓" : "—"}
                      </td>))}
                  </tr>))}</tbody>
              </table>
            </div>
            <p className="text-sm text-charcoal/65 mt-4">
              Assign roles to demo staff on the <Link href="/admin/staff" className="font-semibold text-primary-dark hover:underline">Staff page</Link>.
              In production, roles come from Clerk metadata + staff_assignments and are
              enforced server-side — never granted through public registration.
            </p>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function RolesPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <DashboardShell kind="admin" title="Staff & Roles" real><RealStaffAdminPage /></DashboardShell>
    : <DemoRolesPage />;
}
