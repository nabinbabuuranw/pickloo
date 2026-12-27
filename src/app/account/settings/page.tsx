"use client";
import { RealAccountNotWiredPage } from "@/components/account-real";
import { useBackend } from "@/components/use-backend";
import { useDemo } from "@/components/demo-provider";
import { Card, DashboardShell } from "@/components/dashboard";

const TOGGLES = [
  ["emailNotifications", "Email notifications", "Order and support updates by email (not connected yet)."],
  ["smsNotifications", "SMS notifications", "Order updates by SMS (no SMS provider connected)."],
  ["marketingEmails", "Marketing emails", "Offers and new products. Off by default; never sent in demo."],
] as const;
function DemoSettingsPage() {
  const { db, update, resetDemo } = useDemo();
  return (
    <DashboardShell kind="account" title="Settings (demo)">
      <div className="space-y-6 max-w-2xl">
        <Card title="Notification preferences (demo)">
          <ul className="space-y-4">{TOGGLES.map(([key, label, hint]) => (
            <li key={key} className="flex items-start justify-between gap-4">
              <div><p className="font-semibold">{label}</p><p className="text-sm text-charcoal/60">{hint}</p></div>
              <button type="button" role="switch" aria-checked={db.profile.settings[key]} aria-label={label}
                onClick={() => update((d) => { d.profile.settings[key] = !d.profile.settings[key]; })}
                className={`shrink-0 w-12 h-7 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-primary-dark ${db.profile.settings[key] ? "bg-charcoal-deep" : "bg-charcoal/25"}`}>
                <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${db.profile.settings[key] ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </li>))}</ul>
        </Card>
        <Card title="Account security">
          <p className="text-sm text-charcoal/65">Password, email verification and sessions arrive with Supabase Auth.
          Nothing here pretends to change a real password.</p>
        </Card>
        <Card title="Demo data">
          <p className="text-sm text-charcoal/65 mb-4">Reset orders, tickets and settings stored in this browser back to seed data.</p>
          <button className="rounded-full border border-primary-dark text-primary-dark font-semibold px-5 py-2.5 text-sm hover:bg-primary-dark hover:text-white"
            onClick={() => { if (window.confirm("Reset all local demo data?")) resetDemo(); }}>
            Reset demo data</button>
        </Card>
      </div>
    </DashboardShell>
  );
}

export default function SettingsPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured ? <RealAccountNotWiredPage title="Settings" /> : <DemoSettingsPage />;
}
