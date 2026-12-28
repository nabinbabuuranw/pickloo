import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { updateOrderStatus } from "@/lib/server/orders";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";

const schema = z.object({
  orderId: z.string().min(3).max(64),
  action: z.enum(["toggle", "release", "complete"]),
  lineKey: z.string().max(32).optional(),
  checked: z.boolean().optional(),
});

/** Packing state. First toggle claims the box; anyone else gets 409 with
 * the holder's email. Claiming also assigns an unassigned order to me so
 * status moves are allowed afterwards. */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("staff");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid request" }, 400);
  const me = gate.actor.user.email.toLowerCase();
  const { orderId, action } = parsed.data;
  try {
    const [order] = await query("SELECT status FROM orders WHERE id = $1", [orderId]);
    if (!order) return json({ error: "Order not found." }, 404);

    if (action === "release") {
      await query(
        "UPDATE order_packing SET claimed_by = '', claimed_at = NULL, updated_at = now() WHERE order_id = $1 AND claimed_by = $2",
        [orderId, me]);
      return json({ ok: true, released: true });
    }

    if (action === "complete") {
      await query(
        `INSERT INTO order_packing (order_id) VALUES ($1)
         ON CONFLICT (order_id) DO NOTHING`, [orderId]);
      const rows = await query(
        `UPDATE order_packing
            SET packed_by = $2, packed_at = now(), claimed_by = $2, updated_at = now()
          WHERE order_id = $1 AND (claimed_by = '' OR claimed_by = $2)
          RETURNING checked_lines`,
        [orderId, me]);
      if (rows.length === 0)
        return json({ error: "Another staff member is packing this order." }, 409);
      await query(
        "UPDATE orders SET assigned_staff_email = $2 WHERE id = $1 AND assigned_staff_email = ''",
        [orderId, me]);
      if (order.status !== "packed") {
        await updateOrderStatus(orderId, "packed" as never, me, "Packed by staff");
      }
      await auditLog(me, "order.packed", orderId);
      return json({ ok: true, packed: true });
    }

    if (!parsed.data.lineKey) return json({ error: "lineKey required" }, 400);
    await query(
      `INSERT INTO order_packing (order_id, claimed_by, claimed_at)
       VALUES ($1, $2, now()) ON CONFLICT (order_id) DO NOTHING`, [orderId, me]);
    const current = await query(
      "SELECT claimed_by, checked_lines FROM order_packing WHERE order_id = $1",
      [orderId]);
    const holder: string = current[0]?.claimed_by ?? "";
    if (holder && holder !== me) {
      return json(
        { error: `Being packed by ${holder}. Ask them to release it.` }, 409);
    }
    const set = new Set<string>(
      Array.isArray(current[0]?.checked_lines)
        ? current[0].checked_lines.map(String) : []);
    if (parsed.data.checked === false) set.delete(parsed.data.lineKey);
    else set.add(parsed.data.lineKey);
    const rows = await query(
      `UPDATE order_packing
          SET checked_lines = $2::jsonb, claimed_by = $3,
              claimed_at = COALESCE(claimed_at, now()), updated_at = now()
        WHERE order_id = $1 AND (claimed_by = '' OR claimed_by = $3)
        RETURNING checked_lines`,
      [orderId, JSON.stringify([...set]), me]);
    if (rows.length === 0)
      return json({ error: "Another staff member is packing this order." }, 409);
    await query(
      "UPDATE orders SET assigned_staff_email = $2 WHERE id = $1 AND assigned_staff_email = ''",
      [orderId, me]);
    return json({ ok: true, checked: rows[0].checked_lines });
  } catch (err) { return serverError(err); }
}
