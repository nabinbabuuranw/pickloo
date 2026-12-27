import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { notify } from "@/lib/server/notifications";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
const schema = z.object({ body: z.string().trim().min(2).max(4000) });
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("support");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Write a reply first." }, 400);
  const { id } = await params;
  try {
    const [ticket] = await query("SELECT * FROM support_tickets WHERE id = $1", [id]);
    if (!ticket) return json({ error: "Ticket not found." }, 404);
    const author = gate.actor.user.name || "Pickloo Support";
    await query(
      "INSERT INTO ticket_messages (ticket_id, author, author_email, is_staff, body) VALUES ($1,$2,$3,true,$4)",
      [id, author, gate.actor.user.email, parsed.data.body]);
    const message = { author, body: parsed.data.body, createdAt: new Date().toISOString() };
    await query(
      `UPDATE support_tickets SET messages = messages || $2::jsonb,
         status = 'waiting_customer', updated_at = now() WHERE id = $1`,
      [id, JSON.stringify([message])]);
    await auditLog(gate.actor.user.email, "ticket.reply", id);
    await notify({ clerkUserId: ticket.clerk_user_id, email: ticket.email,
      title: `Support replied on ${id}`, body: parsed.data.body.slice(0, 160) });
    return json({ ok: true });
  } catch (err) { return serverError(err); }
}
