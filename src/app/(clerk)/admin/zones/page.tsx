"use client";
import { RealZonesPage } from "@/components/admin-core";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";

export default function AdminZonesPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Delivery Zones"><Card><PanelSkeleton /></Card></DashboardShell>;
  if (!backend.dbConfigured)
    return (
      <DashboardShell kind="admin" title="Delivery Zones">
        <Card title="Database not connected">
          <p className="text-charcoal/65">
            Delivery zones are stored in the database, which is not connected in
            this environment. Checkout keeps the phone-confirmed delivery flow.
          </p>
        </Card>
      </DashboardShell>
    );
  return <RealZonesPage />;
}
