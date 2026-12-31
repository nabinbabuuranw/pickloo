"use client";
import { RealStaffAdminPage } from "@/components/role-dashboards";
import { useBackend } from "@/components/use-backend";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import {
  ALL_PERMISSIONS, ROLES, ROLE_LABELS, ROLE_PERMISSIONS, STAFF_ROLES, can, uid, withAudit, type Role,
} from "@/lib/demo-db";

function DemoStaffPage() {
  const { db, role, update } = useDemo();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [staffRole, setStaffRole] = useState<Role>("customer_support");
  const [msg, setMsg] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 3 || !email.includes("@")) return setMsg("Enter a demo staff name and email.");
    update((d) => {
      d.staff.push({ id: uid("staff"), name: name.trim(), email: email.trim(), role: staffRole, active: true });
      withAudit(d, role, "staff.create", `${name.trim()} as ${staffRole} (demo)`);
    });
    setName(""); setEmail("");
    setMsg("Demo staff member added. Real staff accounts come via Clerk + staff_assignments, never public registration.");
  }
  return (
    <DashboardShell kind="admin" title="Staff (demo)">
      <PermissionGate permission="staff:read">
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-2 items-start">
            <Card title="Demo staff">
              <ul className="space-y-3">{db.staff.map((s) => (
                <li key={s.id} className="border border-charcoal/10 rounded-2xl p-4">
                  <div className="flex flex-wrap gap-2 items-center justify-between">
                    <p className="font-bold">{s.name}</p>
                    <div className="flex gap-2"><Badge>{ROLE_LABELS[s.role]}</Badge>
                      <Badge tone={s.active ? "green" : "amber"}>{s.active ? "Active" : "Inactive"}</Badge></div>
                  </div>
                  <p className="text-sm text-charcoal/65 mt-1">{s.email}</p>
                  <button className={`${btnGhost} mt-3`} onClick={() => update((d) => {
                    const x = d.staff.find((y) => y.id === s.id); if (x) x.active = !x.active;
                    withAudit(d, role, "staff.toggle", s.name);
                  })}>{s.active ? "Deactivate" : "Activate"}</button>
                </li>))}</ul>
            </Card>
            <Card title="Add demo staff member">
              <form onSubmit={submit} className="space-y-4" noValidate>
                <Field label="Name" htmlFor="name"><input id="name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Demo Staff" /></Field>
                <Field label="Email" htmlFor="email"><input id="email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@example.com" /></Field>
                <Field label="Role" htmlFor="role"><select id="role" className={inputClass} value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as Role)}>
                  {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select></Field>
                <div className="flex gap-3 items-center flex-wrap"><button className={btnPrimary} type="submit">Add demo staff</button>
                  {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}</div>
              </form>
            </Card>
          </div>
          <Card title="Permission matrix (demo UI enforcement; real = Supabase RLS + server)">
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[760px]">
                <thead><tr className="text-left border-b border-charcoal/15">
                  <th className="py-2 pr-3">Permission</th>
                  {ROLES.map((r) => <th key={r} className="px-2">{ROLE_LABELS[r].replace(" (demo)","")}</th>)}
                </tr></thead>
                <tbody>{ALL_PERMISSIONS.map((perm) => (
                  <tr key={perm} className="border-b border-charcoal/10">
                    <td className="py-1.5 pr-3 font-mono">{perm}</td>
                    {ROLES.map((r) => (
                      <td key={r} className="px-2" aria-label={`${r} ${can(r, perm) ? "has" : "lacks"} ${perm}`}>
                        {ROLE_PERMISSIONS[r].includes(perm) ? "✓" : "—"}
                      </td>))}
                  </tr>))}</tbody>
              </table>
            </div>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function StaffPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <DashboardShell kind="admin" title="Staff & Roles" real><RealStaffAdminPage /></DashboardShell>
    : <DemoStaffPage />;
}
