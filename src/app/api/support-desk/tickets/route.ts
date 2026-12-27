import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { hydrateTickets } from "@/lib/server/support";
import { guardDb, json, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("support");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    const rows = await query(
      "SELECT * FROM support_tickets ORDER BY (status IN ('resolved','closed')), created_at DESC LIMIT 200");
    const tickets = await hydrateTickets(rows);
    const meta = new Map(rows.map((r: any) => [r.id, r]));
    return json({ tickets: tickets.map((t) => ({
      ...t, customerName: meta.get(t.id)?.customer_name ?? "",
      email: meta.get(t.id)?.email ?? "",
    })) });
  } catch (err) { return serverError(err); }
}
