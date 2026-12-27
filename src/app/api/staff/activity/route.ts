import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { guardDb, json, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("staff");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    const activity = await query(
      "SELECT * FROM audit_logs WHERE lower(actor) = $1 ORDER BY created_at DESC LIMIT 100",
      [gate.actor.user.email.toLowerCase()]);
    return json({ activity });
  } catch (err) { return serverError(err); }
}
