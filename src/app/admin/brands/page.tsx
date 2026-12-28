"use client";
import { RealBrandsPage, AdminDbAbsentPage } from "@/components/admin-modules";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";

export default function Page() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Brands" real><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealBrandsPage /> : <AdminDbAbsentPage title="Brands" />;
}
