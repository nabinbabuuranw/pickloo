import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { listAllOrders } from "@/lib/server/orders";
import { auditLog } from "@/lib/server/audit";
import { notify } from "@/lib/server/notifications";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("delivery");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    const orders = await listAllOrders(200);
    const deliveries = await query("SELECT * FROM deliveries ORDER BY updated_at DESC");
    const byOrder = new Map(deliveries.map((d: any) => [d.order_id, d]));
    const me = gate.actor.user.email.toLowerCase();
    const isSuper = gate.actor.role === "super_admin";
    const visible = orders
      .filter((o) => !["cancelled","refunded"].includes(o.status))
      .map((o) => ({ order: o, delivery: byOrder.get(o.id) ?? null }))
      .filter(({ delivery }) =>
        isSuper || !delivery?.assigned_to || delivery.assigned_to.toLowerCase() === me);
    return json({ deliveries: visible,
      history: deliveries.filter((d: any) => ["delivered","failed"].includes(d.status)) });
  } catch (err) { return serverError(err); }
}
const schema = z.object({
  orderId: z.string().min(3).max(64),
  assignedTo: z.string().trim().email().max(200),
});
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("delivery");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Enter the delivery staff email." }, 400);
  try {
    const [order] = await query("SELECT id FROM orders WHERE id = $1", [parsed.data.orderId]);
    if (!order) return json({ error: "Order not found." }, 404);
    const rows = await query(
      `INSERT INTO deliveries (order_id, assigned_to, status) VALUES ($1,$2,'assigned')
       ON CONFLICT (order_id) DO UPDATE SET assigned_to = $2,
         status = CASE WHEN deliveries.status = 'pending' THEN 'assigned' ELSE deliveries.status END,
         updated_at = now() RETURNING *`,
      [parsed.data.orderId, parsed.data.assignedTo.toLowerCase()]);
    await auditLog(gate.actor.user.email, "delivery.assign",
      `${parsed.data.orderId} -> ${parsed.data.assignedTo}`);
    await notify({ email: parsed.data.assignedTo,
      title: `Delivery assigned: ${parsed.data.orderId}` });
    return json({ delivery: rows[0] });
  } catch (err) { return serverError(err); }
}
