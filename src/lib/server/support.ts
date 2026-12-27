import { randomInt } from "node:crypto";
import { query } from "./db";
import type { RealTicket } from "@/lib/orders-shared";

/* eslint-disable @typescript-eslint/no-explicit-any */
function rowToTicket(r: any, dbMessages?: any[]): RealTicket {
  return {
    id: r.id, subject: r.subject, category: r.category, priority: r.priority,
    status: r.status, orderId: r.order_id, assignedTo: r.assigned_to ?? "",
    messages: dbMessages && dbMessages.length > 0
      ? dbMessages.map((m) => ({
          author: m.author, body: m.body,
          createdAt: new Date(m.created_at).toISOString(),
        }))
      : Array.isArray(r.messages) ? r.messages : [],
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

export async function hydrateTickets(rows: any[]): Promise<RealTicket[]> {
  if (rows.length === 0) return [];
  const msgs = await query(
    "SELECT * FROM ticket_messages WHERE ticket_id = ANY($1) ORDER BY id",
    [rows.map((r) => r.id)],
  ).catch(() => []);
  return rows.map((r) => rowToTicket(r, msgs.filter((m: any) => m.ticket_id === r.id)));
}

export async function listTickets(userId: string): Promise<RealTicket[]> {
  const rows = await query(
    "SELECT * FROM support_tickets WHERE clerk_user_id = $1 ORDER BY created_at DESC LIMIT 100",
    [userId],
  );
  return hydrateTickets(rows);
}

export async function createTicket(
  user: { userId: string; name: string; email: string },
  input: { subject: string; category: string; priority: string; orderId?: string; body: string },
): Promise<RealTicket> {
  const id = `TKT-${randomInt(100000, 1000000)}`;
  const message = {
    author: user.name || user.email || "Customer",
    body: input.body,
    createdAt: new Date().toISOString(),
  };
  const rows = await query(
    `INSERT INTO support_tickets (id, clerk_user_id, customer_name, email, subject,
       category, priority, status, order_id, messages)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'open',$8,$9::jsonb) RETURNING *`,
    [id, user.userId, user.name, user.email, input.subject, input.category,
     input.priority, input.orderId ?? "", JSON.stringify([message])],
  );
  await query(
    "INSERT INTO ticket_messages (ticket_id, author, author_email, is_staff, body) VALUES ($1,$2,$3,false,$4)",
    [id, message.author, user.email, input.body],
  ).catch(() => {});
  return rowToTicket(rows[0]);
}

export async function replyTicket(
  user: { userId: string; name: string; email: string },
  id: string,
  body: string,
): Promise<RealTicket | null> {
  const message = {
    author: user.name || user.email || "Customer",
    body,
    createdAt: new Date().toISOString(),
  };
  const rows = await query(
    `UPDATE support_tickets
       SET messages = messages || $3::jsonb,
           status = CASE WHEN status = 'waiting_customer' THEN 'in_progress' ELSE status END,
           updated_at = now()
     WHERE id = $1 AND clerk_user_id = $2 RETURNING *`,
    [id, user.userId, JSON.stringify([message])],
  );
  if (rows[0])
    await query(
      "INSERT INTO ticket_messages (ticket_id, author, author_email, is_staff, body) VALUES ($1,$2,$3,false,$4)",
      [id, message.author, user.email, body],
    ).catch(() => {});
  return rows[0] ? (await hydrateTickets(rows))[0] : null;
}
