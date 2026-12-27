"use client";
import { RealNotWiredPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import Link from "next/link";
import { useDemo } from "@/components/demo-provider";
import { Badge, Card, DashboardShell, PermissionGate } from "@/components/dashboard";

const ROWS: [string, string, string][] = [
  ["Database", "Demo localStorage only", "Supabase project (owner approval)"],
  ["Authentication", "Not connected — demo role switcher", "Supabase Auth + staff assignments"],
  ["Payments", "COD demo state only", "Merchant accounts + sandbox (eSewa/Khalti/Fonepay)"],
  ["Delivery fees", "Pending owner confirmation", "Owner fee table per zone"],
  ["Prices / stock", "Demo catalogue, pending confirmation", "Owner-confirmed catalogue"],
  ["Email / SMS", "Not connected", "Provider choice + credentials"],
  ["Deployment", "Local only, not deployed", "Staging → owner-approved production"],
];
function DemoAdminSettingsPage() {
  const { db, resetDemo } = useDemo();
  return (
    <DashboardShell kind="admin" title="Settings (demo)">
      <PermissionGate permission="settings:write">
        <div className="space-y-6">
          <Card title="Platform status — honest checklist">
            <div className="overflow-x-auto"><table className="w-full text-sm min-w-[560px]">
              <thead><tr className="text-left border-b border-charcoal/15"><th className="py-2">Area</th><th>Now</th><th>Needed</th></tr></thead>
              <tbody>{ROWS.map(([area, now, needed]) => (
                <tr key={area} className="border-b border-charcoal/10">
                  <td className="py-2.5 font-semibold">{area}</td>
                  <td><Badge tone="amber">{now}</Badge></td><td className="text-charcoal/70">{needed}</td></tr>))}
              </tbody></table></div>
            <p className="text-sm mt-4">Site announcement (demo): <strong>{db.siteSettings.announcement}</strong>{" "}
              <Link href="/admin/content" className="font-semibold text-primary-dark">Edit in Content →</Link></p>
          </Card>
          <Card title="Demo data controls">
            <p className="text-sm text-charcoal/65 mb-4">Demo DB version {db.version} · {db.orders.length} demo orders · {db.tickets.length} demo tickets · stored only in this browser.</p>
            <button className="rounded-full border border-primary-dark text-primary-dark font-semibold px-5 py-2.5 text-sm hover:bg-primary-dark hover:text-white"
              onClick={() => { if (window.confirm("Reset all local demo data to seed?")) resetDemo(); }}>
              Reset demo data to seed</button>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function AdminSettingsPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <RealNotWiredPage title="Settings" />
    : <DemoAdminSettingsPage />;
}
