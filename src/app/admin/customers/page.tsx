"use client";
import { RealCustomersPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, Card, DashboardShell, PermissionGate, Stat } from "@/components/dashboard";
import { inputClass } from "@/components/ui";
import { formatNpr } from "@/lib/money";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoCustomersPage() {
  const { db } = useDemo();
  const [query, setQuery] = useState("");
  const customers = db.customers.filter((c) =>
    (c.fullName + c.email + c.phone).toLowerCase().includes(query.toLowerCase()));
  return (
    <DashboardShell kind="admin" title="Customers (demo)">
      <PermissionGate permission="customers:read">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Demo customer profiles" value={String(db.customers.length)} hint="Seed only — no real customers" />
            <Stat label="Demo orders" value={String(db.orders.length)} />
            <Stat label="Open demo tickets" value={String(db.tickets.filter((t) => t.status !== "closed" && t.status !== "resolved").length)} />
          </div>
          <Card>
            <label className="block max-w-md text-sm font-semibold mb-4">Search demo customers
              <input aria-label="Search demo customers" className={`${inputClass} mt-1.5`} value={query}
                onChange={(e) => setQuery(e.target.value)} placeholder="Name, email, phone" /></label>
            {customers.length === 0 ? <p className="text-charcoal/65 py-6 text-center">No demo customers match.</p> : (
              <div className="overflow-x-auto"><table className="w-full text-sm min-w-[640px]">
                <thead><tr className="text-left border-b border-charcoal/15"><th className="py-2">Customer (demo)</th><th>Contact</th><th>Orders</th><th>Demo spend</th><th>Tickets</th><th>Status</th></tr></thead>
                <tbody>{customers.map((c) => {
                  const orders = db.orders.filter((o) => o.customerId === c.id);
                  return (
                    <tr key={c.id} className="border-b border-charcoal/10">
                      <td className="py-3 font-semibold">{c.fullName}<br /><span className="text-xs font-normal text-charcoal/55">{c.id}</span></td>
                      <td>{c.email}<br />{c.phone}</td>
                      <td>{orders.length}</td>
                      <td>{formatNpr(orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.totalPaisa, 0))}</td>
                      <td>{db.tickets.filter((t) => t.customerId === c.id).length}</td>
                      <td><Badge tone="green">Active (demo)</Badge></td>
                    </tr>); })}
                </tbody></table></div>
            )}
            <p className="text-xs text-charcoal/55 mt-4">Staff notes with access restrictions and real customer status arrive with Supabase profiles + RLS. </p>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function CustomersPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealCustomersPage /> : <DemoCustomersPage />;
}
