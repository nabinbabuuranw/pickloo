import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { updateOrderStatus } from "@/lib/server/orders";
import { auditLog } from "@/lib/server/audit";
import { DELIVERY_STATUSES, orderStatusForDelivery } from "@/lib/roles";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
const schema = z.object({
  status: z.enum(DELIVERY_STATUSES).optional(),
  notes: z.string().max(1000).optional(),
  failedReason: z.string().max(500).optional(),
});
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("delivery");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid delivery update" }, 400);
  if (parsed.data.status === "failed" && !parsed.data.failedReason?.trim())
    return json({ error: "Give a reason for the failed delivery." }, 400);
  const { id } = await params;
  try {
    const [delivery] = await query("SELECT * FROM deliveries WHERE id = $1", [Number(id)]);
    if (!delivery) return json({ error: "Delivery not found." }, 404);
    const me = gate.actor.user.email.toLowerCase();
    if (gate.actor.role !== "super_admin" && delivery.assigned_to &&
        delivery.assigned_to.toLowerCase() !== me)
      return json({ error: "This delivery is assigned to someone else." }, 403);
    // Sync order status first (enforced transitions); failure aborts cleanly.
    const orderStatus = parsed.data.status
      ? orderStatusForDelivery(parsed.data.status) : null;
    if (orderStatus) {
      const [order] = await query("SELECT status FROM orders WHERE id = $1", [delivery.order_id]);
      if (order && order.status !== orderStatus)
        await updateOrderStatus(delivery.order_id, orderStatus as never, me,
          `Delivery: ${parsed.data.status}`);
    }
    const rows = await query(
      `UPDATE deliveries SET status = COALESCE($2, status),
         notes = COALESCE($3, notes), failed_reason = COALESCE($4, failed_reason),
         updated_at = now() WHERE id = $1 RETURNING *`,
      [Number(id), parsed.data.status ?? null, parsed.data.notes ?? null,
       parsed.data.failedReason ?? null]);
    await auditLog(me, "delivery.update", `${delivery.order_id} -> ${parsed.data.status ?? "note"}`);
    return json({ delivery: rows[0] });
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/Invalid order transition/i.test(m))
      return json({ error: `Order cannot move that way yet: ${m}` }, 409);
    return serverError(err);
  }
}
