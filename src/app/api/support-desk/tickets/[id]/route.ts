import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { hydrateTickets } from "@/lib/server/support";
import { notify } from "@/lib/server/notifications";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
const schema = z.object({
  status: z.enum(["open","assigned","in_progress","waiting_customer","resolved","closed"]).optional(),
  priority: z.enum(["low","normal","high","urgent"]).optional(),
  assignedTo: z.string().trim().email().max(200).optional().or(z.literal("")),
});
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("support");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid update" }, 400);
  const { id } = await params;
  try {
    const rows = await query(
      `UPDATE support_tickets SET status = COALESCE($2, status),
         priority = COALESCE($3, priority), assigned_to = COALESCE($4, assigned_to),
         updated_at = now() WHERE id = $1 RETURNING *`,
      [id, parsed.data.status ?? null, parsed.data.priority ?? null,
       parsed.data.assignedTo === undefined ? null : parsed.data.assignedTo.toLowerCase()]);
    if (!rows[0]) return json({ error: "Ticket not found." }, 404);
    await auditLog(gate.actor.user.email, "ticket.update", id);
    if (parsed.data.assignedTo)
      await notify({ email: parsed.data.assignedTo, title: `Support ticket ${id} assigned to you` });
    return json({ ticket: rows[0] });
  } catch (err) { return serverError(err); }
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("support");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const { id } = await params;
  try {
    const rows = await query("SELECT * FROM support_tickets WHERE id = $1", [id]);
    if (!rows[0]) return json({ error: "Ticket not found." }, 404);
    const [ticket] = await hydrateTickets(rows);
    return json({ ticket: { ...ticket,
      customerName: rows[0].customer_name ?? "", email: rows[0].email ?? "" } });
  } catch (err) { return serverError(err); }
}
