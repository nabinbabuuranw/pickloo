"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useBackend } from "@/components/use-backend";
import type { RealAddress } from "@/lib/orders-shared";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import { NEPAL_PROVINCES } from "@/lib/validation";
import { uid, type DemoAddress } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

const blank = { label: "", province: "Koshi", district: "", municipality: "", ward: "", city: "", locality: "", address: "" };
function DemoAddressesPage() {
  const { db, update } = useDemo();
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const mine = db.addresses.filter((a) => a.customerId === db.profile.id);
  function submit(e: FormEvent) {
    e.preventDefault();
    if ([form.label, form.district, form.municipality, form.locality, form.address].some((v) => v.trim().length < 2))
      return setMsg("Fill every address field (at least 2 characters each).");
    update((d) => {
      const data = { ...form, city: form.municipality };
      if (editing) d.addresses = d.addresses.map((a) => a.id === editing ? { ...a, ...data } : a);
      else d.addresses.push({ id: uid("addr"), customerId: d.profile.id, ...data, isDefault: mine.length === 0 });
    });
    setForm(blank); setEditing(null); setMsg("Demo address saved locally.");
  }
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  return (
    <DashboardShell kind="account" title="Addresses (demo)">
      <div className="grid gap-6 xl:grid-cols-2 items-start">
        <Card title={editing ? "Edit demo address" : "Add demo address"}>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Label" htmlFor="label"><input id="label" className={inputClass} value={form.label} onChange={set("label")} placeholder="Home" /></Field>
            <Field label="Province" htmlFor="province"><select id="province" className={inputClass} value={form.province} onChange={set("province")}>
              {NEPAL_PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></Field>
            <Field label="District" htmlFor="district"><input id="district" className={inputClass} value={form.district} onChange={set("district")} /></Field>
            <Field label="Municipality" htmlFor="municipality"><input id="municipality" className={inputClass} value={form.municipality} onChange={set("municipality")} placeholder="e.g. Inaruwa" /></Field>
            <Field label="Ward (optional)" htmlFor="ward"><input id="ward" inputMode="numeric" className={inputClass} value={form.ward} onChange={set("ward")} placeholder="e.g. 1" /></Field>
            <Field label="Locality" htmlFor="locality"><input id="locality" className={inputClass} value={form.locality} onChange={set("locality")} /></Field>
            <Field label="Full address" htmlFor="address"><input id="address" className={inputClass} value={form.address} onChange={set("address")} /></Field>
            <div className="sm:col-span-2 flex gap-3 items-center">
              <button className={btnPrimary} type="submit">{editing ? "Save changes" : "Add address"}</button>
              {editing && <button type="button" className={btnGhost} onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}
              {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}
            </div>
          </form>
        </Card>
        <Card title="Saved demo addresses">
          {mine.length === 0 ? <p className="text-charcoal/65">No demo addresses saved yet.</p> : (
            <ul className="space-y-3">{mine.map((a: DemoAddress) => (
              <li key={a.id} className="border border-line rounded-2xl p-4">
                <div className="flex gap-2 items-center"><p className="font-bold">{a.label}</p>
                  {a.isDefault && <Badge tone="green">Default</Badge>}</div>
                <p className="text-sm text-charcoal/65 mt-1">{a.address}, {a.locality}, {a.municipality || a.city}{a.ward ? ` Ward ${a.ward}` : ""}, {a.district}, {a.province}</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <button className={btnGhost} onClick={() => { setEditing(a.id); setForm({ ...blank, ...a }); }}>Edit</button>
                  {!a.isDefault && <button className={btnGhost} onClick={() => update((d) => {
                    d.addresses = d.addresses.map((x) => ({ ...x, isDefault: x.id === a.id && x.customerId === d.profile.id }));
                  })}>Make default</button>}
                  <button className={btnGhost} onClick={() => update((d) => {
                    d.addresses = d.addresses.filter((x) => x.id !== a.id);
                  })}>Delete</button>
                </div>
              </li>))}</ul>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}

function RealAddressesPage() {
  const [addresses, setAddresses] = useState<RealAddress[] | null>(null);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  async function load() {
    const res = await fetch("/api/account/addresses");
    const data = await res.json().catch(() => ({}));
    if (res.ok) setAddresses(data.addresses);
    else setMsg(data.error ?? "Could not load addresses.");
  }
  useEffect(() => { load(); }, []);
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });
  async function submit(e: FormEvent) {
    e.preventDefault();
    if ([form.label, form.district, form.municipality, form.locality, form.address]
        .some((v) => v.trim().length < 2))
      return setMsg("Fill every address field (at least 2 characters each).");
    const res = await fetch(
      editing ? `/api/account/addresses/${encodeURIComponent(editing)}` : "/api/account/addresses",
      { method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(data.error ?? "Could not save the address.");
    setForm(blank); setEditing(null); setMsg("Address saved.");
    load();
  }
  async function makeDefault(a: RealAddress) {
    await fetch(`/api/account/addresses/${encodeURIComponent(a.id)}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...a, isDefault: true }) });
    load();
  }
  async function remove(a: RealAddress) {
    await fetch(`/api/account/addresses/${encodeURIComponent(a.id)}`, { method: "DELETE" });
    load();
  }
  return (
    <DashboardShell kind="account" title="Addresses" real>
      <div className="grid gap-6 xl:grid-cols-2 items-start">
        <Card title={editing ? "Edit address" : "Add address"}>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Label" htmlFor="label"><input id="label" className={inputClass} value={form.label} onChange={set("label")} placeholder="Home" /></Field>
            <Field label="Province" htmlFor="province"><select id="province" className={inputClass} value={form.province} onChange={set("province")}>
              {NEPAL_PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></Field>
            <Field label="District" htmlFor="district"><input id="district" className={inputClass} value={form.district} onChange={set("district")} /></Field>
            <Field label="Municipality" htmlFor="municipality"><input id="municipality" className={inputClass} value={form.municipality} onChange={set("municipality")} placeholder="e.g. Inaruwa" /></Field>
            <Field label="Ward (optional)" htmlFor="ward"><input id="ward" inputMode="numeric" className={inputClass} value={form.ward} onChange={set("ward")} placeholder="e.g. 1" /></Field>
            <Field label="Locality" htmlFor="locality"><input id="locality" className={inputClass} value={form.locality} onChange={set("locality")} /></Field>
            <Field label="Full address" htmlFor="address"><input id="address" className={inputClass} value={form.address} onChange={set("address")} /></Field>
            <div className="sm:col-span-2 flex gap-3 items-center">
              <button className={btnPrimary} type="submit">{editing ? "Save changes" : "Add address"}</button>
              {editing && <button type="button" className={btnGhost} onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}
              {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}
            </div>
          </form>
        </Card>
        <Card title="Saved addresses">
          {addresses === null ? <PanelSkeleton />
            : addresses.length === 0 ? <p className="text-charcoal/65">No addresses saved yet.</p> : (
            <ul className="space-y-3">{addresses.map((a) => (
              <li key={a.id} className="border border-line rounded-2xl p-4">
                <div className="flex gap-2 items-center"><p className="font-bold">{a.label}</p>
                  {a.isDefault && <Badge tone="green">Default</Badge>}</div>
                <p className="text-sm text-charcoal/65 mt-1">{a.address}, {a.locality}, {a.municipality || a.city}{a.ward ? ` Ward ${a.ward}` : ""}, {a.district}, {a.province}</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <button className={btnGhost} onClick={() => { setEditing(a.id); setForm({ ...blank, ...a }); }}>Edit</button>
                  {!a.isDefault && <button className={btnGhost} onClick={() => makeDefault(a)}>Make default</button>}
                  <button className={btnGhost} onClick={() => remove(a)}>Delete</button>
                </div>
              </li>))}</ul>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}

export default function AddressesPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="account" title="Addresses"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealAddressesPage /> : <DemoAddressesPage />;
}
