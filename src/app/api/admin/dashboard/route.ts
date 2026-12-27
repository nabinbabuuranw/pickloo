import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, serverError } from "@/lib/server/http";
import { getDashboardStats } from "@/lib/server/dashboard-stats";
import { parsePeriod } from "@/lib/periods";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    const period = parsePeriod(new URL(req.url).searchParams.get("period"));
    return json({ dashboard: await getDashboardStats(period) });
  } catch (err) { return serverError(err); }
}
