import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { updateOrderStatus } from "@/lib/server/orders";
import { recordCodCollection } from "@/lib/server/cod";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";

const schema = z.object({
  orderId: z.string().min(3).max(64),
  outcome: z.enum(["delivered", "refused", "returned"]),
  reason: z.string().max(300).optional(),
  collectedPaisa: z.number().int().min(0).optional(),
  note: z.string().max(300).optional(),
});

/** Delivery outcomes record facts: delivered+COD collected (idempotent),
 * refused = failed delivery (status unchanged, owner decides), returned =
 * return_requested only after delivery. Staff never cancel/refund. */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("staff");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid request" }, 400);
  const me = gate.actor.user.email.toLowerCase();
  const { orderId, outcome } = parsed.data;
  try {
    const [order] = await query(
      "SELECT status, payment_method, total_paisa FROM orders WHERE id = $1",
      [orderId]);
    if (!order) return json({ error: "Order not found." }, 404);

    if (outcome === "delivered") {
      if (order.status === "delivered") return json({ ok: true, alreadyDone: true });
      let collected: { alreadyRecorded: boolean; collectedPaisa: number } | null = null;
      if (order.payment_method === "cod") {
        collected = await recordCodCollection(orderId, me, parsed.data.collectedPaisa);
      }
      await updateOrderStatus(orderId, "delivered" as never, me,
        parsed.data.note ?? "Delivered");
      await query(
        `INSERT INTO deliveries (order_id, status, notes) VALUES ($1, 'delivered', $2)
         ON CONFLICT (order_id) DO UPDATE SET status = 'delivered',
           notes = EXCLUDED.notes, updated_at = now()`,
        [orderId, parsed.data.note ?? ""]);
      await auditLog(me, "order.delivered", orderId);
      return json({ ok: true, collected });
    }

    if (outcome === "refused") {
      const reason = (parsed.data.reason ?? "").trim();
      if (!reason) return json({ error: "Say why it was refused." }, 400);
      await query(
        `INSERT INTO deliveries (order_id, status, failed_reason, notes)
         VALUES ($1, 'failed', $2, $3)
         ON CONFLICT (order_id) DO UPDATE SET status = 'failed',
           failed_reason = EXCLUDED.failed_reason, updated_at = now()`,
        [orderId, reason, parsed.data.note ?? ""]);
      await query(
        "INSERT INTO order_status_history (order_id, status, note) VALUES ($1, $2, $3)",
        [orderId, order.status, `Refused at the door: ${reason} (${me})`]);
      await auditLog(me, "order.refused", `${orderId}: ${reason}`);
      return json({ ok: true, status: order.status });
    }

    const reason = (parsed.data.reason ?? "").trim();
    if (!reason) return json({ error: "Say why it came back." }, 400);
    if (order.status !== "delivered")
      return json(
        { error: "A return can only be recorded after the order was delivered." },
        409);
    await updateOrderStatus(orderId, "return_requested" as never, me,
      `Return: ${reason}`);
    await auditLog(me, "order.return_requested", `${orderId}: ${reason}`);
    return json({ ok: true });
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/not found|Cancelled|Invalid order transition/i.test(m))
      return json({ error: m }, 409);
    return serverError(err);
  }
}
