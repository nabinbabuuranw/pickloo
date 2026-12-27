"use client";
import { RealNotWiredPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import { uid, withAudit, type BannerPlacement, type DemoBanner } from "@/lib/demo-db";

const PLACEMENTS: { id: BannerPlacement; label: string }[] = [
  { id: "announcement", label: "Announcement bar" },
  { id: "hero", label: "Homepage hero" },
  { id: "promo", label: "Homepage promo" },
];
const blank = { title: "", subtitle: "", ctaText: "", ctaLink: "/shop",
  placement: "promo" as BannerPlacement, sortOrder: "1", active: false };

function DemoBannersPage() {
  const { db, role, update } = useDemo();
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const banners = [...db.banners].sort((a, b) =>
    a.placement.localeCompare(b.placement) || a.sortOrder - b.sortOrder);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (form.title.trim().length < 4) return setMsg("Banner title needs 4+ characters.");
    if (form.ctaLink && !form.ctaLink.startsWith("/"))
      return setMsg("CTA link must be an internal path starting with /.");
    const data = { title: form.title.trim(), subtitle: form.subtitle.trim(),
      ctaText: form.ctaText.trim(), ctaLink: form.ctaLink.trim(),
      placement: form.placement, sortOrder: Number(form.sortOrder) || 1, active: form.active };
    update((d) => {
      if (editing) d.banners = d.banners.map((b) => b.id === editing ? { ...b, ...data } : b);
      else d.banners.push({ id: uid("banner"), ...data });
      withAudit(d, role, editing ? "banner.update" : "banner.create", `${data.placement}: ${data.title} (demo)`);
    });
    setForm(blank); setEditing(null);
    setMsg("Demo banner saved. Active announcement/promo banners show on the storefront in this browser; real publishing needs the backend + owner-confirmed copy.");
  }
  function edit(b: DemoBanner) {
    setEditing(b.id);
    setForm({ title: b.title, subtitle: b.subtitle, ctaText: b.ctaText, ctaLink: b.ctaLink,
      placement: b.placement, sortOrder: String(b.sortOrder), active: b.active });
  }
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <DashboardShell kind="admin" title="Banners (demo)">
      <PermissionGate permission="banners:write">
        <div className="grid gap-6 xl:grid-cols-2 items-start">
          <Card title="Demo banners">
            <p className="text-sm text-charcoal/65 mb-4">
              Seed banners use verified facts only. The active <strong>announcement</strong> and
              <strong> promo</strong> banners are wired to the storefront demo layer (this browser);
              hero copy stays code-managed until the backend connects.
            </p>
            <ul className="space-y-3">{banners.map((b) => (
              <li key={b.id} className="border border-charcoal/10 rounded-2xl p-4">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <p className="font-bold">{b.title}</p>
                  <div className="flex gap-2">
                    <Badge>{PLACEMENTS.find((p) => p.id === b.placement)?.label} · #{b.sortOrder}</Badge>
                    <Badge tone={b.active ? "green" : "amber"}>{b.active ? "Active" : "Inactive"}</Badge>
                  </div>
                </div>
                {b.subtitle && <p className="text-sm text-charcoal/65 mt-1">{b.subtitle}</p>}
                {b.ctaText && <p className="text-sm text-charcoal/55 mt-1">CTA: {b.ctaText} → {b.ctaLink}</p>}
                <div className="mt-3 rounded-xl bg-charcoal-deep text-white px-4 py-3" aria-label="Banner preview">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-primary-light">Preview · {b.placement}</p>
                  <p className="font-extrabold mt-0.5">{b.title}</p>
                  {b.subtitle && <p className="text-sm text-white/75">{b.subtitle}</p>}
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  <button className={btnGhost} onClick={() => edit(b)}>Edit</button>
                  <button className={btnGhost} onClick={() => update((d) => {
                    const x = d.banners.find((y) => y.id === b.id); if (x) x.active = !x.active;
                    withAudit(d, role, "banner.toggle", b.title);
                  })}>{b.active ? "Deactivate" : "Activate"}</button>
                  <button className={btnGhost} onClick={() => update((d) => {
                    d.banners = d.banners.filter((y) => y.id !== b.id);
                    withAudit(d, role, "banner.delete", b.title);
                  })}>Delete</button>
                </div>
              </li>))}</ul>
          </Card>
          <Card title={editing ? "Edit demo banner" : "New demo banner"}>
            <form onSubmit={submit} className="space-y-4" noValidate>
              <Field label="Title" htmlFor="title"><input id="title" className={inputClass} value={form.title} onChange={set("title")} /></Field>
              <Field label="Subtitle" htmlFor="subtitle"><textarea id="subtitle" rows={2} className={inputClass} value={form.subtitle} onChange={set("subtitle")} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Placement" htmlFor="placement">
                  <select id="placement" className={inputClass} value={form.placement}
                    onChange={(e) => setForm({ ...form, placement: e.target.value as BannerPlacement })}>
                    {PLACEMENTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select></Field>
                <Field label="Sort order" htmlFor="sortOrder"><input id="sortOrder" type="number" className={inputClass} value={form.sortOrder} onChange={set("sortOrder")} /></Field>
                <Field label="CTA text" htmlFor="ctaText"><input id="ctaText" className={inputClass} value={form.ctaText} onChange={set("ctaText")} placeholder="Shop Now" /></Field>
                <Field label="CTA link (internal)" htmlFor="ctaLink"><input id="ctaLink" className={inputClass} value={form.ctaLink} onChange={set("ctaLink")} placeholder="/shop" /></Field>
              </div>
              <label className="flex items-center gap-2.5 text-sm font-medium">
                <input type="checkbox" className="accent-primary-dark w-4 h-4" checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                Active (demo storefront in this browser)
              </label>
              <div className="flex gap-3 items-center flex-wrap">
                <button className={btnPrimary} type="submit">{editing ? "Save banner" : "Create banner"}</button>
                {editing && <button type="button" className={btnGhost} onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}
                {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}
              </div>
            </form>
          </Card>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function BannersPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <RealNotWiredPage title="Banners" />
    : <DemoBannersPage />;
}
