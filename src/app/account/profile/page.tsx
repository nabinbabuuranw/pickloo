"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { btnPrimary, Card, DashboardShell } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import { useBackend } from "@/components/use-backend";
import { emailSchema, nepalMobileSchema } from "@/lib/validation";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoProfilePage() {
  const { db, update } = useDemo();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "" });
  const [msg, setMsg] = useState("");
  useEffect(() => { setForm({ fullName: db.profile.fullName, email: db.profile.email, phone: db.profile.phone }); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.profile.id]);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (form.fullName.trim().length < 2) return setMsg("Enter your full name.");
    if (!emailSchema.safeParse(form.email).success) return setMsg("Enter a valid email address.");
    if (!nepalMobileSchema.safeParse(form.phone).success) return setMsg("Enter a valid Nepal mobile number.");
    update((d) => { d.profile = { ...d.profile, ...form };
      d.customers = d.customers.map((c) => c.id === d.profile.id ? { ...c, ...form } : c); });
    setMsg("Demo profile saved locally. Real profile sync needs Supabase Auth.");
  }
  return (
    <DashboardShell kind="account" title="Profile">
      <Card title="Demo profile">
        <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2 max-w-2xl" noValidate>
          <Field label="Full name" htmlFor="fullName"><input id="fullName" className={inputClass} value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
          <Field label="Email" htmlFor="email"><input id="email" type="email" className={inputClass} value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Nepal mobile" htmlFor="phone"><input id="phone" type="tel" className={inputClass} value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <div className="sm:col-span-2 flex items-center gap-4">
            <button className={btnPrimary} type="submit">Save demo profile</button>
            {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}
          </div>
        </form>
        <p className="mt-5 text-sm text-charcoal/60">Password change is unavailable until Supabase Auth is connected — no fake password flow is offered.</p>
      </Card>
    </DashboardShell>
  );
}

function RealProfilePage() {
  const [profile, setProfile] = useState<{ name: string; email: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/account/profile")
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error ?? "Could not load your profile.");
        setProfile(data.profile);
      })
      .catch((e) => setError(e.message));
  }, []);
  return (
    <DashboardShell kind="account" title="Profile" real>
      <Card title="Your profile">
        {error ? <p role="alert" className="text-primary-dark">{error}</p>
          : !profile ? <PanelSkeleton /> : (
          <dl className="grid gap-5 sm:grid-cols-2 max-w-2xl">
            <div><dt className="text-sm font-semibold mb-1.5">Full name</dt>
              <dd className="text-charcoal/80">{profile.name || "—"}</dd></div>
            <div><dt className="text-sm font-semibold mb-1.5">Email</dt>
              <dd className="text-charcoal/80">{profile.email || "—"}</dd></div>
          </dl>
        )}
        <p className="mt-5 text-sm text-charcoal/60">
          Name, email and password are managed securely through your Pickloo
          account (Clerk) — use the account button in the header to update them.
        </p>
      </Card>
    </DashboardShell>
  );
}

export default function ProfilePage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="account" title="Profile"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealProfilePage /> : <DemoProfilePage />;
}
