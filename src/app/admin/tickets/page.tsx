"use client";
import { RealTicketsPage } from "@/components/admin-core";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";

export default function AdminTicketsPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Support Tickets"><Card><PanelSkeleton /></Card></DashboardShell>;
  if (!backend.dbConfigured)
    return (
      <DashboardShell kind="admin" title="Support Tickets">
        <Card title="Database not connected">
          <p className="text-charcoal/65">
            Real tickets need the database. Demo tickets are in Support.
          </p>
        </Card>
      </DashboardShell>
    );
  return <RealTicketsPage />;
}
