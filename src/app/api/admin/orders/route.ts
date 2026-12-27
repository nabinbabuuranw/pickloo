import { listOrdersPage } from "@/lib/server/orders";
import { parseOrdersQuery } from "@/lib/orders-query";
import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, serverError } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * Admin order triage list. Query: status (comma list or repeated),
 * period=today|7d|30d|all, from/to (Nepal dates or ISO), search,
 * page/pageSize, sort=oldest|newest. No params = all statuses,
 * oldest first, first page of 20 (UI passes its triage defaults).
 */
export async function GET(req: Request) {
  const guard = guardDb();
  if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  try {
    const parsed = parseOrdersQuery(new URL(req.url).searchParams);
    return json(await listOrdersPage(parsed));
  } catch (err) {
    return serverError(err);
  }
}
