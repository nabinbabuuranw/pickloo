"use client";
import { RealCollectionsPage, AdminDbAbsentPage } from "@/components/admin-modules";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";

export default function Page() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Collections" real><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealCollectionsPage /> : <AdminDbAbsentPage title="Collections" />;
}
