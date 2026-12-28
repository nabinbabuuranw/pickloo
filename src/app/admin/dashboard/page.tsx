"use client";
import Link from "next/link";
import { RealDashboardPage } from "@/components/admin-core";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";

/** Real dashboard (zip-core): today/open/tickets/7-day/stock/readiness. */
export default function AdminDashboardPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Dashboard"><Card><PanelSkeleton /></Card></DashboardShell>;
  if (!backend.dbConfigured)
    return (
      <DashboardShell kind="admin" title="Dashboard">
        <Card title="Database not connected">
          <p className="text-charcoal/65">
            Real dashboard stats need the database. The labelled demo overview is at{" "}
            <Link href="/admin" className="font-semibold text-primary-dark underline">Admin Overview</Link>.
          </p>
        </Card>
      </DashboardShell>
    );
  return <RealDashboardPage />;
}
