"use client";
import { RealContentPage } from "@/components/admin-modules";
import { useBackend } from "@/components/use-backend";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { Field, inputClass } from "@/components/ui";
import { uid, withAudit, type DemoFaq, type DemoPage } from "@/lib/demo-db";

function DemoPagesPage() {
  const { db, role, update } = useDemo();
  const [selected, setSelected] = useState<string>(db.pages[0]?.id ?? "");
  const page = db.pages.find((p) => p.id === selected) ?? db.pages[0];
  const [draft, setDraft] = useState<{ title: string; body: string; status: DemoPage["status"] } | null>(null);
  const [faqForm, setFaqForm] = useState({ question: "", answer: "" });
  const [editingFaq, setEditingFaq] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const form = draft ?? (page ? { title: page.title, body: page.body, status: page.status }
    : { title: "", body: "", status: "draft" as const });
  const faqs = [...db.faqs].sort((a, b) => a.sortOrder - b.sortOrder);

  function savePage(e: FormEvent) {
    e.preventDefault();
    if (!page) return;
    if (form.title.trim().length < 3 || form.body.trim().length < 10)
      return setMsg("Page title 3+ and body 10+ characters.");
    update((d) => {
      const x = d.pages.find((y) => y.id === page.id);
      if (x) { x.title = form.title.trim(); x.body = form.body.trim();
        x.status = form.status; x.updatedAt = new Date().toISOString(); }
      withAudit(d, role, "page.update", `/${page.slug} (${form.status}, demo)`);
    });
    setDraft(null);
    setMsg("Demo page saved locally. Public pages keep verified copy until the backend + owner-approved text connect — publishing here does not change the live site.");
  }
  function saveFaq(e: FormEvent) {
    e.preventDefault();
    if (faqForm.question.trim().length < 5 || faqForm.answer.trim().length < 10)
      return setMsg("FAQ question 5+ and answer 10+ characters.");
    update((d) => {
      if (editingFaq) {
        const x = d.faqs.find((y) => y.id === editingFaq);
        if (x) { x.question = faqForm.question.trim(); x.answer = faqForm.answer.trim(); }
      } else {
        d.faqs.push({ id: uid("faq"), question: faqForm.question.trim(),
          answer: faqForm.answer.trim(),
          sortOrder: Math.max(0, ...d.faqs.map((f) => f.sortOrder)) + 1 });
      }
      withAudit(d, role, editingFaq ? "faq.update" : "faq.create", faqForm.question.trim());
    });
    setFaqForm({ question: "", answer: "" }); setEditingFaq(null);
    setMsg("Demo FAQ saved locally. Public /faq still shows verified copy until the backend connects.");
  }
  function moveFaq(faq: DemoFaq, dir: -1 | 1) {
    update((d) => {
      const sorted = [...d.faqs].sort((a, b) => a.sortOrder - b.sortOrder);
      const i = sorted.findIndex((f) => f.id === faq.id);
      const j = i + dir;
      if (j < 0 || j >= sorted.length) return;
      [sorted[i].sortOrder, sorted[j].sortOrder] = [sorted[j].sortOrder, sorted[i].sortOrder];
      d.faqs = sorted;
    });
  }

  return (
    <DashboardShell kind="admin" title="Pages & FAQ (demo)">
      <PermissionGate permission="pages:write">
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-[280px_1fr] items-start">
            <Card title="Website pages (demo)">
              <ul className="grid gap-2">{db.pages.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => { setSelected(p.id); setDraft(null); }}
                    aria-current={page?.id === p.id || undefined}
                    className={`w-full text-left rounded-xl px-3.5 py-2.5 text-sm font-medium border transition-colors ${
                      page?.id === p.id ? "border-primary-dark bg-primary-dark/5" : "border-charcoal/10 hover:border-primary-dark"}`}>
                    <span className="flex items-center justify-between gap-2">
                      {p.title}
                      <Badge tone={p.status === "published" ? "green" : "amber"}>{p.status}</Badge>
                    </span>
                    <span className="block text-xs text-charcoal/65 mt-0.5">/{p.slug}</span>
                  </button>
                </li>))}</ul>
              <p className="text-xs text-charcoal/65 mt-4">
                Policy pages stay draft until owner-confirmed text exists. Nothing here
                publishes to the live storefront yet.
              </p>
            </Card>
            <Card title={page ? `Edit /${page.slug} (demo)` : "Edit page (demo)"}>
              {page && (
                <form onSubmit={savePage} className="space-y-4" noValidate>
                  <Field label="Title" htmlFor="page-title">
                    <input id="page-title" className={inputClass} value={form.title}
                      onChange={(e) => setDraft({ ...form, title: e.target.value })} /></Field>
                  <Field label="Body" htmlFor="page-body">
                    <textarea id="page-body" rows={7} className={inputClass} value={form.body}
                      onChange={(e) => setDraft({ ...form, body: e.target.value })} /></Field>
                  <Field label="Status" htmlFor="page-status">
                    <select id="page-status" className={inputClass} value={form.status}
                      onChange={(e) => setDraft({ ...form, status: e.target.value as DemoPage["status"] })}>
                      <option value="draft">Draft</option>
                      <option value="published">Published (demo layer only)</option>
                    </select></Field>
                  <div className="flex gap-3 items-center flex-wrap">
                    <button className={btnPrimary} type="submit">Save demo page</button>
                    {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}
                  </div>
                </form>
              )}
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-2 items-start">
            <Card title="FAQ manager (demo)">
              <ul className="space-y-3">{faqs.map((f) => (
                <li key={f.id} className="border border-charcoal/10 rounded-2xl p-4">
                  <p className="font-bold text-sm">{f.question}</p>
                  <p className="text-sm text-charcoal/65 mt-1">{f.answer}</p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button className={btnGhost} onClick={() => { setEditingFaq(f.id);
                      setFaqForm({ question: f.question, answer: f.answer }); }}>Edit</button>
                    <button className={btnGhost} aria-label={`Move up: ${f.question}`} onClick={() => moveFaq(f, -1)}>↑</button>
                    <button className={btnGhost} aria-label={`Move down: ${f.question}`} onClick={() => moveFaq(f, 1)}>↓</button>
                    <button className={btnGhost} onClick={() => update((d) => {
                      d.faqs = d.faqs.filter((y) => y.id !== f.id);
                      withAudit(d, role, "faq.delete", f.question);
                    })}>Delete</button>
                  </div>
                </li>))}</ul>
            </Card>
            <Card title={editingFaq ? "Edit demo FAQ" : "New demo FAQ"}>
              <form onSubmit={saveFaq} className="space-y-4" noValidate>
                <Field label="Question" htmlFor="faq-q">
                  <input id="faq-q" className={inputClass} value={faqForm.question}
                    onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })} /></Field>
                <Field label="Answer" htmlFor="faq-a">
                  <textarea id="faq-a" rows={4} className={inputClass} value={faqForm.answer}
                    onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })} /></Field>
                <div className="flex gap-3 items-center flex-wrap">
                  <button className={btnPrimary} type="submit">{editingFaq ? "Save FAQ" : "Add FAQ"}</button>
                  {editingFaq && <button type="button" className={btnGhost}
                    onClick={() => { setEditingFaq(null); setFaqForm({ question: "", answer: "" }); }}>Cancel</button>}
                </div>
              </form>
            </Card>
          </div>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function PagesPage() {
  const backend = useBackend();
  if (backend.loading) return null;
  return backend.dbConfigured
    ? <RealContentPage title="Pages & FAQ" />
    : <DemoPagesPage />;
}
