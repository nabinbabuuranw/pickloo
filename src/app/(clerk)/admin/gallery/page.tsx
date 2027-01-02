"use client";
import { AdminDbAbsentPage } from "@/components/admin-modules";
import { RealGalleryPage } from "@/components/admin-gallery";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";

export default function Page() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Gallery" real><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealGalleryPage /> : <AdminDbAbsentPage title="Gallery" />;
}
