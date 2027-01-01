"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Card, DashboardShell } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";
import { AdminHealthReadinessCard } from "@/components/admin-real";

/**
 * Launch readiness (also at /admin/launch-readiness): every
 * to-be-confirmed field in one place, computed server-side from real
 * DB/env state by /api/admin/readiness. "Owner to confirm" items
 * cannot be verified from data — nothing here invents business data.
 */
interface Item {
  label: string;
  done: boolean | null;
  detail: string;
  href?: string;
  action?: string;
}

export default function LaunchPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/readiness")
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error ?? "admin");
        setItems(body.items ?? []);
      })
      .catch(() =>
        setError("Admin access needed — sign in at /admin/login with an ADMIN_EMAILS account, then reload."));
  }, []);

  const doneCount = items?.filter((i) => i.done).length ?? 0;
  const notDoneCount = items?.filter((i) => i.done === false).length ?? 0;
  const ownerCount = items?.filter((i) => i.done === null).length ?? 0;
  return (
    <DashboardShell kind="admin" title="Launch Readiness" real>
      {error ? (
        <Card><p className="font-bold">{error}</p></Card>
      ) : items === null ? (
        <Card><PanelSkeleton /></Card>
      ) : (
        <div className="space-y-4">
          <AdminHealthReadinessCard />
          <Card title={`Launch checklist — ${doneCount}/${items.length} done`}>
            <p className="text-sm text-charcoal/65">
              {notDoneCount} not done · {ownerCount} owner to confirm.
              Everything the owner still has to confirm or fill, in one place,
              read live from the database and environment.
              “Owner to confirm” items cannot be verified from data alone.
            </p>
            <p className="mt-3 text-sm">
              <Link href="/admin/audit-logs"
                className="inline-flex min-h-11 items-center font-semibold text-primary-dark underline">
                History / audit log — who changed what
              </Link>
            </p>
          </Card>
          {items.map((item) => (
            <Card key={item.label}>
              <div className="flex flex-wrap items-start gap-3">
                <Badge tone={item.done ? "green" : item.done === null ? "amber" : "red"}>
                  {item.done ? "Done" : item.done === null ? "Owner to confirm" : "Not done"}
                </Badge>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-charcoal">{item.label}</p>
                  <p className="mt-1 text-sm text-charcoal/65">{item.detail}</p>
                </div>
                {item.href && (
                  <Link href={item.href} className="shrink-0 rounded-full border border-primary-dark px-4 py-2 text-sm font-semibold text-primary-dark hover:bg-primary-dark hover:text-white">
                    {item.action ?? "Open"}
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
