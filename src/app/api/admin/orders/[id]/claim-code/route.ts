import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, serverError } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
import { query } from "@/lib/server/db";
import { issueClaimCode } from "@/lib/server/order-claim";
import { auditLog } from "@/lib/server/audit";
export const dynamic = "force-dynamic";
/** Super-admin: create/replace a claim code (old orders, lost code). Shown once. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  if (!rateLimit(clientKey(req, "admin-claim-code"), 20, 15 * 60 * 1000).ok)
    return json({ error: "Too many requests." }, 429);
  try {
    const { id } = await ctx.params;
    const rows = await query("SELECT id, clerk_user_id FROM orders WHERE UPPER(id)=UPPER($1)", [id]);
    if (!rows[0]) return json({ error: "Order not found." }, 404);
    if (rows[0].clerk_user_id)
      return json({ error: "This order is already linked to an account. Unlink it first if it must move." }, 409);
    const claimCode = await issueClaimCode(rows[0].id);
    await auditLog(admin.user.email || admin.user.userId, "order.claim_code_issue", "claim code issued", { entity: "order", entityId: rows[0].id, actorRole: admin.role });
    return json({ orderId: rows[0].id, claimCode });
  } catch (err) { return serverError(err); }
}
