"use client";
import { RealNotWiredPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useEffect, useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import { withAudit } from "@/lib/demo-db";

function DemoContentPage() {
  const { db, role, update } = useDemo();
  const [form, setForm] = useState(db.siteSettings);
  const [msg, setMsg] = useState("");
  useEffect(() => { setForm(db.siteSettings); }, [db.siteSettings]);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (form.announcement.trim().length < 4) return setMsg("Announcement needs 4+ characters.");
    update((d) => { d.siteSettings = { ...form, announcement: form.announcement.trim() };
      withAudit(d, role, "content.settings", "Updated demo site settings"); });
    setMsg("Demo site settings saved locally. The live storefront banner changes only after Supabase content connects.");
  }
  return (
    <DashboardShell kind="admin" title="Content & Site Settings (demo)">
      <PermissionGate permission="content:write">
        <Card title="Demo site settings">
          <form onSubmit={submit} className="space-y-4 max-w-2xl" noValidate>
            <Field label="Announcement bar text" htmlFor="announcement">
              <input id="announcement" className={inputClass} value={form.announcement}
                onChange={(e) => setForm({ ...form, announcement: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Support email" htmlFor="supportEmail">
                <input id="supportEmail" type="email" className={inputClass} value={form.supportEmail}
                  onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} /></Field>
              <Field label="Support phone" htmlFor="supportPhone">
                <input id="supportPhone" className={inputClass} value={form.supportPhone}
                  onChange={(e) => setForm({ ...form, supportPhone: e.target.value })} /></Field>
            </div>
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input type="checkbox" className="accent-primary-dark w-4 h-4" checked={form.storeOpen}
                onChange={(e) => setForm({ ...form, storeOpen: e.target.checked })} />
              Store open (demo flag — does not open/close the real store)
            </label>
            <div className="flex gap-3 items-center flex-wrap">
              <button className={btnPrimary} type="submit">Save demo settings</button>
              {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}
            </div>
          </form>
          <p className="text-sm text-charcoal/60 mt-5">Homepage sections, policy pages and blog content stay code-managed until
          Supabase content tables + owner-approved copy exist. Unverified claims are never added here.</p>
        </Card>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function ContentPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <RealNotWiredPage title="Content" />
    : <DemoContentPage />;
}
