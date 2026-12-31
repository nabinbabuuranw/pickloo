"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useBackend } from "@/components/use-backend";
import type { RealTicket } from "@/lib/orders-shared";
import { useDemo } from "@/components/demo-provider";
import { btnGhost, btnPrimary, Card, DashboardShell } from "@/components/dashboard";
import { TicketThread, validateAttachment } from "@/components/support-ui";
import { Field, inputClass } from "@/components/ui";
import { uid, type Priority } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

const CATEGORIES = ["Order question", "Delivery", "Return / refund request", "Product question", "Complaint", "Other"];
function DemoSupportPage() {
  const { db, update } = useDemo();
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priority, setPriority] = useState<Priority>("normal");
  const [orderId, setOrderId] = useState("");
  const [body, setBody] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [msg, setMsg] = useState("");
  const [reply, setReply] = useState<Record<string, string>>({});
  const mine = db.tickets.filter((t) => t.customerId === db.profile.id);
  const myOrders = db.orders.filter((o) => o.customerId === db.profile.id);

  function onFile(file: File | undefined) {
    if (!file) return setAttachmentName("");
    const err = validateAttachment(file);
    if (err) { setMsg(err); setAttachmentName(""); return; }
    setAttachmentName(file.name); setMsg("");
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (subject.trim().length < 4 || body.trim().length < 10)
      return setMsg("Add a subject (4+ characters) and message (10+ characters).");
    const now = new Date().toISOString();
    update((d) => {
      const id = `DEMO-T-${d.ticketSeq++}`;
      d.tickets.unshift({ id, customerId: d.profile.id, customerName: d.profile.fullName,
        subject: subject.trim(), category, priority, status: "open", assignee: "", orderId,
        messages: [{ id: uid("msg"), author: d.profile.fullName, authorRole: "customer",
          body: body.trim(), createdAt: now, attachmentName: attachmentName || undefined }],
        internalNotes: [], createdAt: now, updatedAt: now });
      d.notifications.unshift({ id: uid("notif"), audience: "admin", title: "New demo support ticket",
        body: `${id}: ${subject.trim()}`, read: false, createdAt: now });
    });
    setSubject(""); setBody(""); setAttachmentName("");
    setMsg("Demo ticket created — see it below and in Admin → Support (same demo database). No real message was sent.");
  }
  function sendReply(ticketId: string) {
    const text = (reply[ticketId] ?? "").trim();
    if (text.length < 2) return;
    update((d) => {
      const t = d.tickets.find((x) => x.id === ticketId);
      if (!t) return;
      t.messages.push({ id: uid("msg"), author: d.profile.fullName, authorRole: "customer",
        body: text, createdAt: new Date().toISOString() });
      if (t.status === "waiting_customer") t.status = "in_progress";
      t.updatedAt = new Date().toISOString();
    });
    setReply({ ...reply, [ticketId]: "" });
  }
  return (
    <DashboardShell kind="account" title="Support (demo)">
      <div className="grid gap-6 xl:grid-cols-2 items-start">
        <Card title="New demo support ticket">
          <p className="text-sm text-charcoal/65 mb-4">Support hours are not confirmed yet, so no response-time promise is made here.
          Urgent? Call <a href="tel:+9779716311232" className="font-semibold text-primary-dark">+977 9716311232</a>.</p>
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label="Subject" htmlFor="subject"><input id="subject" className={inputClass} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category" htmlFor="category"><select id="category" className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Priority" htmlFor="priority"><select id="priority" className={inputClass} value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                {["low", "normal", "high", "urgent"].map((p) => <option key={p} value={p} className="capitalize">{p}</option>)}</select></Field>
            </div>
            <Field label="Related demo order (optional)" htmlFor="orderId">
              <select id="orderId" className={inputClass} value={orderId} onChange={(e) => setOrderId(e.target.value)}>
                <option value="">None</option>
                {myOrders.map((o) => <option key={o.id} value={o.id}>{o.id}</option>)}</select></Field>
            <Field label="Message" htmlFor="body"><textarea id="body" rows={4} className={inputClass} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
            <Field label="Attachment (optional, JPG/PNG/WebP/PDF, max 5 MB)" htmlFor="attachment"
              hint="Demo limitation: only the file name is stored, never the file itself.">
              <input id="attachment" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" className={inputClass}
                onChange={(e) => onFile(e.target.files?.[0])} /></Field>
            {attachmentName && <p className="text-sm">📎 {attachmentName}</p>}
            <div className="flex gap-3 items-center flex-wrap"><button className={btnPrimary} type="submit">Create demo ticket</button>
              {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}</div>
          </form>
        </Card>
        <div className="space-y-4">
          <h2 className="text-lg font-extrabold">Your demo tickets ({mine.length})</h2>
          {mine.length === 0 ? <Card><p className="text-charcoal/65">No demo tickets yet.</p></Card> :
            mine.map((t) => (
              <Card key={t.id} title={`${t.id} — ${t.subject}`}>
                <TicketThread ticket={t} />
                {t.status !== "closed" && (
                  <div className="mt-4 flex gap-2">
                    <label className="sr-only" htmlFor={`reply-${t.id}`}>Reply to {t.id}</label>
                    <input id={`reply-${t.id}`} className={inputClass} placeholder="Write a reply…"
                      value={reply[t.id] ?? ""} onChange={(e) => setReply({ ...reply, [t.id]: e.target.value })} />
                    <button className={btnGhost} onClick={() => sendReply(t.id)}>Reply</button>
                  </div>
                )}
              </Card>
            ))}
        </div>
      </div>
    </DashboardShell>
  );
}

function RealSupportPage() {
  const [tickets, setTickets] = useState<RealTicket[] | null>(null);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priority, setPriority] = useState<Priority>("normal");
  const [orderId, setOrderId] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState("");
  const [reply, setReply] = useState<Record<string, string>>({});
  async function load() {
    const res = await fetch("/api/support");
    const data = await res.json().catch(() => ({}));
    if (res.ok) setTickets(data.tickets);
    else setMsg(data.error ?? "Could not load tickets.");
  }
  useEffect(() => { load(); }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (subject.trim().length < 4 || body.trim().length < 10)
      return setMsg("Add a subject (4+ characters) and message (10+ characters).");
    const res = await fetch("/api/support", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, category, priority, orderId, body }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(data.error ?? "Could not create the ticket.");
    setSubject(""); setBody(""); setOrderId("");
    setMsg(`Ticket ${data.ticket.id} created — we will reply here.`);
    load();
  }
  async function sendReply(ticketId: string) {
    const text = (reply[ticketId] ?? "").trim();
    if (text.length < 2) return;
    const res = await fetch(`/api/support/${encodeURIComponent(ticketId)}/reply`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text }) });
    if (res.ok) { setReply({ ...reply, [ticketId]: "" }); load(); }
  }
  return (
    <DashboardShell kind="account" title="Support" real>
      <div className="grid gap-6 xl:grid-cols-2 items-start">
        <Card title="New support ticket">
          <p className="text-sm text-charcoal/65 mb-4">
          Urgent? Call <a href="tel:+9779716311232" className="font-semibold text-primary-dark">+977 9716311232</a>.</p>
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label="Subject" htmlFor="subject"><input id="subject" className={inputClass} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category" htmlFor="category"><select id="category" className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Priority" htmlFor="priority"><select id="priority" className={inputClass} value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                {["low", "normal", "high", "urgent"].map((p) => <option key={p} value={p} className="capitalize">{p}</option>)}</select></Field>
            </div>
            <Field label="Related order ID (optional)" htmlFor="orderId">
              <input id="orderId" className={inputClass} value={orderId} placeholder="e.g. PKL-123456"
                onChange={(e) => setOrderId(e.target.value)} /></Field>
            <Field label="Message" htmlFor="body"><textarea id="body" rows={4} className={inputClass} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
            <div className="flex gap-3 items-center flex-wrap"><button className={btnPrimary} type="submit">Create ticket</button>
              {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}</div>
          </form>
        </Card>
        <div className="space-y-4">
          <h2 className="text-lg font-extrabold">Your tickets ({tickets?.length ?? 0})</h2>
          {tickets === null ? <Card><PanelSkeleton /></Card>
            : tickets.length === 0 ? <Card><p className="text-charcoal/65">No tickets yet.</p></Card>
            : tickets.map((t) => (
              <Card key={t.id} title={`${t.id} — ${t.subject}`}>
                <div className="space-y-3">
                  <p className="text-sm text-charcoal/65 capitalize">{t.status.replace(/_/g, " ")} · {t.category} · {t.priority} priority{t.orderId ? ` · Order ${t.orderId}` : ""}</p>
                  <ul className="space-y-3" aria-label={`Messages for ${t.id}`}>
                    {t.messages.map((m, i) => (
                      <li key={i} className="rounded-2xl px-4 py-3 bg-warm">
                        <p className="text-sm"><strong>{m.author}</strong>{" "}
                          <span className="text-xs text-charcoal/65">{new Date(m.createdAt).toLocaleString("en-GB")}</span></p>
                        <p className="text-sm mt-1 whitespace-pre-wrap">{m.body}</p>
                      </li>
                    ))}
                  </ul>
                </div>
                {t.status !== "closed" && (
                  <div className="mt-4 flex gap-2">
                    <label className="sr-only" htmlFor={`reply-${t.id}`}>Reply to {t.id}</label>
                    <input id={`reply-${t.id}`} className={inputClass} placeholder="Write a reply…"
                      value={reply[t.id] ?? ""} onChange={(e) => setReply({ ...reply, [t.id]: e.target.value })} />
                    <button className={btnGhost} onClick={() => sendReply(t.id)}>Reply</button>
                  </div>
                )}
              </Card>
            ))}
        </div>
      </div>
    </DashboardShell>
  );
}

export default function CustomerSupportPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="account" title="Support"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealSupportPage /> : <DemoSupportPage />;
}
