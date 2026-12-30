"use client";
import { Badge } from "./dashboard";
import { statusTone } from "./order-ui";
import { TICKET_STATUS_LABELS, type DemoTicket } from "@/lib/demo-db";

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export function validateAttachment(file: { name: string; size: number; type: string }): string {
  if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type))
    return "Attachment must be a JPG, PNG, WebP image or PDF.";
  if (file.size > MAX_ATTACHMENT_BYTES) return "Attachment must be 5 MB or smaller.";
  return "";
}

export function TicketThread({ ticket, showInternal = false }: { ticket: DemoTicket; showInternal?: boolean }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">
        <Badge tone={statusTone(ticket.status)}>{TICKET_STATUS_LABELS[ticket.status]}</Badge>
        <Badge tone={statusTone(ticket.priority)}>{ticket.priority} priority</Badge>
        <Badge>{ticket.category}</Badge>
        {ticket.orderId && <Badge>Order {ticket.orderId}</Badge>}
        {ticket.assignee && <Badge tone="green">Assigned: {ticket.assignee}</Badge>}
      </div>
      <ul className="space-y-3" aria-label={`Messages for ${ticket.id}`}>
        {ticket.messages.map((m) => (
          <li key={m.id} className={`rounded-2xl px-4 py-3 ${m.authorRole === "customer" ? "bg-warm" : "bg-success-soft border border-secondary/30"}`}>
            <p className="text-sm"><strong>{m.author}</strong>{" "}
              <span className="text-xs text-charcoal/65">{new Date(m.createdAt).toLocaleString("en-GB")}</span></p>
            <p className="text-sm mt-1 whitespace-pre-wrap">{m.body}</p>
            {m.attachmentName && <p className="text-xs mt-2 text-charcoal/65">📎 {m.attachmentName} (demo: name only, file not stored)</p>}
          </li>
        ))}
      </ul>
      {showInternal && ticket.internalNotes.length > 0 && (
        <div className="rounded-2xl border border-dashed border-charcoal/30 px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-charcoal/65">Internal notes (staff only, demo)</p>
          <ul className="text-sm mt-1.5 space-y-1">{ticket.internalNotes.map((n, i) => <li key={i}>• {n}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
