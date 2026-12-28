"use client";
import { RealInboxPage } from "@/components/admin-real";
import { AssistantGaps } from "@/components/assistant-gaps";
import { useBackend } from "@/components/use-backend";
import { useState } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, btnPrimary, Card, DashboardShell, PermissionGate, Stat } from "@/components/dashboard";
import { TicketThread } from "@/components/support-ui";
import { statusTone } from "@/components/order-ui";
import { inputClass } from "@/components/ui";
import { PanelSkeleton } from "@/components/delayed-skeleton";
import {
  TICKET_STATUSES, TICKET_STATUS_LABELS, canTransitionTicket, uid, withAudit,
  type Priority, type TicketStatus,
} from "@/lib/demo-db";

const TEMPLATES = [
  "Namaste, thank you for contacting PICKLOO. We are checking this for you (demo template).",
  "Your demo order status has been updated — please check Track Order with your demo order ID.",
  "Sorry for the trouble. Could you share your demo order ID and a photo of the issue?",
];
function DemoAdminSupportPage() {
  const { db, role, update } = useDemo();
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState("");
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const tickets = db.tickets.filter((t) =>
    filter === "all" ? true :
    filter === "unassigned" ? !t.assignee && t.status !== "closed" :
    filter === "priority" ? (t.priority === "high" || t.priority === "urgent") && t.status !== "closed" :
    t.status === filter);
  const selected = db.tickets.find((t) => t.id === selectedId) ?? tickets[0];
  const agents = db.staff.filter((s) => s.active);

  function patch(fn: (t: NonNullable<typeof selected>) => void, action: string) {
    if (!selected) return;
    update((d) => {
      const t = d.tickets.find((x) => x.id === selected.id); if (!t) return;
      fn(t); t.updatedAt = new Date().toISOString();
      withAudit(d, role, action, selected.id);
    });
  }
  function changeStatus(status: TicketStatus) {
    if (!selected) return;
    if (!canTransitionTicket(selected.status, status))
      return setMsg(`Cannot move ${TICKET_STATUS_LABELS[selected.status]} → ${TICKET_STATUS_LABELS[status]}. Allowed: ${TICKET_STATUSES.filter((s) => canTransitionTicket(selected.status, s) && s !== selected.status).map((s) => TICKET_STATUS_LABELS[s]).join(", ")}.`);
    setMsg("");
    patch((t) => { t.status = status; }, "support.status");
  }
  function sendReply() {
    if (!selected || reply.trim().length < 2) return;
    const text = reply.trim();
    patch((t) => {
      t.messages.push({ id: uid("msg"), author: `Demo ${role}`, authorRole: role,
        body: text, createdAt: new Date().toISOString() });
      if (t.status === "open") t.status = "in_progress";
    }, "support.reply");
    update((d) => { d.notifications.unshift({ id: uid("notif"), audience: "customer",
      title: "Demo support reply", body: `${selected.id} has a new demo reply.`,
      read: false, createdAt: new Date().toISOString() }); });
    setReply("");
  }
  return (
    <DashboardShell kind="admin" title="Support Inbox (demo)">
      <PermissionGate permission="support:write">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Open (demo)" value={String(db.tickets.filter((t) => t.status === "open").length)} />
            <Stat label="Unassigned (demo)" value={String(db.tickets.filter((t) => !t.assignee && t.status !== "closed").length)} />
            <Stat label="High/urgent (demo)" value={String(db.tickets.filter((t) => (t.priority === "high" || t.priority === "urgent") && t.status !== "closed").length)} />
            <Stat label="Resolved/closed (demo)" value={String(db.tickets.filter((t) => t.status === "resolved" || t.status === "closed").length)} />
          </div>
          <div className="grid gap-6 xl:grid-cols-2 items-start">
            <Card title={`Demo tickets (${tickets.length})`}>
              <label className="block max-w-xs text-sm font-semibold mb-4">Filter inbox
                <select aria-label="Filter tickets" className={`${inputClass} mt-1.5`} value={filter}
                  onChange={(e) => setFilter(e.target.value)}>
                  <option value="all">All tickets</option>
                  <option value="unassigned">Unassigned</option>
                  <option value="priority">High / urgent priority</option>
                  {TICKET_STATUSES.map((s) => <option key={s} value={s}>{TICKET_STATUS_LABELS[s]}</option>)}
                </select></label>
              {tickets.length === 0 ? <p className="text-charcoal/65 py-6 text-center">No demo tickets in this view.</p> : (
                <ul className="space-y-3">{tickets.map((t) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => setSelectedId(t.id)} aria-pressed={selected?.id === t.id}
                      className={`w-full text-left border rounded-2xl p-4 focus-visible:outline-2 focus-visible:outline-primary-dark ${selected?.id === t.id ? "border-primary-dark ring-1 ring-primary-dark" : "border-charcoal/10"}`}>
                      <span className="flex flex-wrap gap-2 items-center">
                        <strong>{t.id}</strong>
                        <Badge tone={statusTone(t.status)}>{TICKET_STATUS_LABELS[t.status]}</Badge>
                        <Badge tone={statusTone(t.priority)}>{t.priority}</Badge>
                      </span>
                      <span className="block font-semibold mt-1.5">{t.subject}</span>
                      <span className="block text-sm text-charcoal/60">{t.customerName} · {t.category}
                        {t.assignee ? ` · ${t.assignee}` : " · unassigned"} · updated {new Date(t.updatedAt).toLocaleDateString("en-GB")}</span>
                    </button>
                  </li>))}</ul>
              )}
            </Card>
            {selected ? (
              <Card title={`${selected.id} — ${selected.subject}`}>
                <TicketThread ticket={selected} showInternal />
                {msg && <p role="alert" className="text-sm text-primary-dark mt-3">{msg}</p>}
                <div className="grid gap-3 sm:grid-cols-3 mt-5">
                  <label className="text-sm font-semibold">Status
                    <select aria-label="Ticket status" className={`${inputClass} mt-1.5`} value={selected.status}
                      onChange={(e) => changeStatus(e.target.value as TicketStatus)}>
                      {TICKET_STATUSES.map((s) => <option key={s} value={s}>{TICKET_STATUS_LABELS[s]}</option>)}
                    </select></label>
                  <label className="text-sm font-semibold">Priority
                    <select aria-label="Ticket priority" className={`${inputClass} mt-1.5`} value={selected.priority}
                      onChange={(e) => patch((t) => { t.priority = e.target.value as Priority; }, "support.priority")}>
                      {["low", "normal", "high", "urgent"].map((p) => <option key={p} value={p} className="capitalize">{p}</option>)}
                    </select></label>
                  <label className="text-sm font-semibold">Assign to (demo staff)
                    <select aria-label="Assign ticket" className={`${inputClass} mt-1.5`} value={selected.assignee}
                      onChange={(e) => patch((t) => { t.assignee = e.target.value;
                        if (e.target.value && t.status === "open") t.status = "assigned"; }, "support.assign")}>
                      <option value="">Unassigned</option>
                      {agents.map((a) => <option key={a.id} value={a.name}>{a.name} ({a.role})</option>)}
                    </select></label>
                </div>
                <div className="mt-5">
                  <p className="text-sm font-semibold mb-2">Response templates (demo)</p>
                  <div className="flex flex-wrap gap-2">
                    {TEMPLATES.map((tpl, i) => (
                      <button key={i} className={btnGhost} onClick={() => setReply(tpl)}>Template {i + 1}</button>))}
                  </div>
                  <label className="sr-only" htmlFor="support-reply">Reply to customer (demo)</label>
                  <textarea id="support-reply" rows={3} className={`${inputClass} mt-3`} value={reply}
                    placeholder="Reply to customer (demo — visible in Account → Support)…"
                    onChange={(e) => setReply(e.target.value)} />
                  <button className={`${btnPrimary} mt-3`} disabled={reply.trim().length < 2} onClick={sendReply}>
                    Send demo reply</button>
                </div>
                <div className="mt-5 flex gap-2">
                  <label className="sr-only" htmlFor="internal-note">Internal note</label>
                  <input id="internal-note" className={inputClass} value={note} placeholder="Internal note (staff only)…"
                    onChange={(e) => setNote(e.target.value)} />
                  <button className={btnGhost} disabled={note.trim().length < 2}
                    onClick={() => { patch((t) => { t.internalNotes.push(note.trim()); }, "support.note"); setNote(""); }}>
                    Add note</button>
                </div>
                <p className="text-xs text-charcoal/55 mt-4">Response-time tracking and realtime chat need Supabase Realtime + a real support operation. No availability promise is shown to customers.</p>
              </Card>
            ) : <Card><p className="text-charcoal/65">Select a demo ticket.</p></Card>}
          </div>
        </div>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function AdminSupportPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return (
    <>
      {backend.dbConfigured ? <RealInboxPage /> : <DemoAdminSupportPage />}
      <div className="mx-auto max-w-[1400px] px-4 pb-10 sm:px-6"><AssistantGaps /></div>
    </>
  );
}
