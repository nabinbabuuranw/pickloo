"use client";
import { RealAuditPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { inputClass } from "@/components/ui";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoAuditLogsPage() {
  const { db } = useDemo();
  const [query, setQuery] = useState("");
  const logs = db.auditLogs.filter((a) =>
    (a.action + a.detail + a.actorRole).toLowerCase().includes(query.toLowerCase()));
  return (
    <DashboardShell kind="admin" title="Audit Logs (demo)">
      <PermissionGate permission="audit:read">
        <Card>
          <p className="text-sm text-charcoal/65 mb-4">Demo admin actions in this browser are logged here.
          Production audit logs live in Supabase <code>audit_logs</code> and are append-only server-side.</p>
          <label className="block max-w-md text-sm font-semibold mb-4">Search logs
            <input aria-label="Search audit logs" className={`${inputClass} mt-1.5`} value={query}
              onChange={(e) => setQuery(e.target.value)} placeholder="order.status, coupon, support…" /></label>
          {logs.length === 0 ? <p className="text-charcoal/65 py-6 text-center">No demo audit entries match.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-sm min-w-[620px]">
              <thead><tr className="text-left border-b border-charcoal/15"><th className="py-2">When</th><th>Actor (demo role)</th><th>Action</th><th>Detail</th></tr></thead>
              <tbody>{logs.slice(0, 100).map((a) => (
                <tr key={a.id} className="border-b border-charcoal/10">
                  <td className="py-2.5 whitespace-nowrap">{new Date(a.createdAt).toLocaleString("en-GB")}</td>
                  <td><Badge>{a.actorRole}</Badge></td>
                  <td className="font-mono text-xs">{a.action}</td><td>{a.detail}</td></tr>))}
              </tbody></table></div>
          )}
        </Card>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function AuditLogsPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealAuditPage /> : <DemoAuditLogsPage />;
}
