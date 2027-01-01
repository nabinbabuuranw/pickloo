import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
import { query } from "@/lib/server/db";
import { auditLog } from "@/lib/server/audit";
export const dynamic = "force-dynamic";
const schema = z.object({ reason: z.string().trim().min(3).max(300) });
/** Super-admin: unlink an order from its account (wrong-account support). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  if (!rateLimit(clientKey(req, "admin-unlink"), 20, 15 * 60 * 1000).ok)
    return json({ error: "Too many requests." }, 429);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Give a reason (at least 3 characters)." }, 400);
  try {
    const { id } = await ctx.params;
    const rows = await query(
      `UPDATE orders SET clerk_user_id=NULL, claimed_at=NULL, claimed_via=NULL
        WHERE UPPER(id)=UPPER($1) RETURNING id`, [id]);
    if (!rows[0]) return json({ error: "Order not found." }, 404);
    await auditLog(admin.user.email || admin.user.userId, "order.unlink", parsed.data.reason, { entity: "order", entityId: rows[0].id, actorRole: admin.role });
    return json({ ok: true, orderId: rows[0].id });
  } catch (err) { return serverError(err); }
}
