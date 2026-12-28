"use client";
import { use } from "react";
import { RealTicketDetailPage } from "@/components/admin-core";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";

export default function AdminTicketDetailPage(
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = use(params);
  const backend = useBackend();
  if (backend.loading || !backend.dbConfigured)
    return (
      <DashboardShell kind="admin" title="Support Ticket">
        <Card><p className="text-charcoal/65">
          {backend.loading ? <PanelSkeleton /> : "Database not connected — real tickets unavailable."}
        </p></Card>
      </DashboardShell>
    );
  return <RealTicketDetailPage id={decodeURIComponent(id)} />;
}
