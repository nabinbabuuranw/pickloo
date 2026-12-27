"use client";
import { RealGalleryPage, AdminDbAbsentPage } from "@/components/admin-modules";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";

export default function Page() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Gallery" real><Card><p className="text-charcoal/65">Loading…</p></Card></DashboardShell>;
  return backend.dbConfigured ? <RealGalleryPage /> : <AdminDbAbsentPage title="Gallery" />;
}
