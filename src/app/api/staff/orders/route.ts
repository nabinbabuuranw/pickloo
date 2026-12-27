import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { listAllOrders, updateOrderStatus } from "@/lib/server/orders";
import { auditLog } from "@/lib/server/audit";
import { ORDER_STATUSES } from "@/lib/order-status";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";

/** Staff: orders assigned to me + unassigned open orders I can claim. */
export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("staff");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    const orders = await listAllOrders(200);
    const me = gate.actor.user.email.toLowerCase();
    const assigned = await query(
      "SELECT id, assigned_staff_email FROM orders WHERE assigned_staff_email <> ''");
    const map = new Map(assigned.map((r: any) => [r.id, r.assigned_staff_email]));
    const mine = orders.filter((o) => map.get(o.id)?.toLowerCase() === me);
    const unassigned = orders.filter(
      (o) => !map.has(o.id) && !["delivered","cancelled","refunded"].includes(o.status));
    const activity = await query(
      "SELECT * FROM audit_logs WHERE lower(actor) = $1 ORDER BY created_at DESC LIMIT 50", [me]);
    return json({ mine, unassigned, activity,
      counts: { assigned: mine.length, unassigned: unassigned.length } });
  } catch (err) { return serverError(err); }
}

const schema = z.object({
  orderId: z.string().min(3).max(64),
  action: z.enum(["claim", "status"]),
  status: z.enum(ORDER_STATUSES as [string, ...string[]]).optional(),
  note: z.string().max(500).optional(),
});
export async function PATCH(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("staff");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid request" }, 400);
  const me = gate.actor.user.email.toLowerCase();
  const isSuper = gate.actor.role === "super_admin";
  try {
    const [row] = await query(
      "SELECT assigned_staff_email FROM orders WHERE id = $1", [parsed.data.orderId]);
    if (!row) return json({ error: "Order not found." }, 404);
    if (parsed.data.action === "claim") {
      if (row.assigned_staff_email && row.assigned_staff_email.toLowerCase() !== me && !isSuper)
        return json({ error: "Already assigned to another staff member." }, 409);
      await query("UPDATE orders SET assigned_staff_email = $2, updated_at = now() WHERE id = $1",
        [parsed.data.orderId, me]);
      await auditLog(me, "order.claim", parsed.data.orderId);
      return json({ ok: true });
    }
    if (!parsed.data.status) return json({ error: "Status required." }, 400);
    if (row.assigned_staff_email.toLowerCase() !== me && !isSuper)
      return json({ error: "Claim this order before processing it." }, 403);
    const order = await updateOrderStatus(
      parsed.data.orderId, parsed.data.status as never, me, parsed.data.note ?? "");
    await auditLog(me, "order.status", `${parsed.data.orderId} -> ${parsed.data.status}`);
    return json({ order });
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/Invalid order transition/i.test(m)) return json({ error: m }, 409);
    return serverError(err);
  }
}
