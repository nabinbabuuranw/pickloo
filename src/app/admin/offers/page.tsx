"use client";
import { RealOffersPage, AdminDbAbsentPage } from "@/components/admin-modules";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";

export default function Page() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Offers & pins" real><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealOffersPage /> : <AdminDbAbsentPage title="Offers & pins" />;
}
