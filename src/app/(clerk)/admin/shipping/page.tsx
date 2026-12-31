"use client";
import { RealShippingPage, AdminDbAbsentPage } from "@/components/admin-modules";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";

export default function Page() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Shipping" real><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealShippingPage /> : <AdminDbAbsentPage title="Shipping" />;
}
