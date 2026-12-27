"use client";
import { RealPolicyPage, AdminDbAbsentPage } from "@/components/admin-modules";
import { useBackend } from "@/components/use-backend";
import { Card, DashboardShell } from "@/components/dashboard";

export default function Page() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Policy & about" real><Card><p className="text-charcoal/65">Loading…</p></Card></DashboardShell>;
  return backend.dbConfigured ? <RealPolicyPage /> : <AdminDbAbsentPage title="Policy & about" />;
}
