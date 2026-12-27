import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, serverError } from "@/lib/server/http";
import { getReadiness } from "@/lib/server/readiness";

export const dynamic = "force-dynamic";

export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    return json(await getReadiness());
  } catch (err) { return serverError(err); }
}
