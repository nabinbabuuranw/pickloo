"use client";
import { RealPolicyPage, AdminDbAbsentPage } from "@/components/admin-modules";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";

export default function Page() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Policy & about" real><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealPolicyPage /> : <AdminDbAbsentPage title="Policy & about" />;
}
