"use client";
import { RealNotWiredPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, Card, DashboardShell, PermissionGate } from "@/components/dashboard";

function DemoAdminNotificationsPage() {
  const { db, update } = useDemo();
  const list = db.notifications.filter((n) => n.audience === "admin");
  return (
    <DashboardShell kind="admin" title="Admin Notifications (demo)">
      <PermissionGate permission="notifications:read">
        <Card>
          <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
            <p className="text-sm text-charcoal/65">{list.filter((n) => !n.read).length} unread demo alert(s): new demo orders, tickets, low stock.</p>
            <button className={btnGhost} onClick={() => update((d) => {
              d.notifications = d.notifications.map((n) => n.audience === "admin" ? { ...n, read: true } : n);
            })}>Mark all read</button>
          </div>
          {list.length === 0 ? <p className="text-charcoal/65 py-6 text-center">No demo admin notifications.</p> : (
            <ul className="space-y-3">{list.map((n) => (
              <li key={n.id} className={`border rounded-2xl p-4 ${n.read ? "border-charcoal/10" : "border-primary-dark/40 bg-primary-dark/5"}`}>
                <div className="flex gap-2 items-center flex-wrap"><p className="font-bold">{n.title}</p>
                  {!n.read && <Badge tone="red">Unread</Badge>}
                  <span className="text-xs text-charcoal/55">{new Date(n.createdAt).toLocaleString("en-GB")}</span></div>
                <p className="text-sm text-charcoal/70 mt-1">{n.body}</p>
                {!n.read && <button className={`${btnGhost} mt-3`} onClick={() => update((d) => {
                  d.notifications = d.notifications.map((x) => x.id === n.id ? { ...x, read: true } : x);
                })}>Mark read</button>}
              </li>))}</ul>
          )}
        </Card>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function AdminNotificationsPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <RealNotWiredPage title="Notifications" />
    : <DemoAdminNotificationsPage />;
}
