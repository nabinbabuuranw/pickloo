import { z } from "zod";
import { query, withTransaction } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
const schema = z.object({ orderId: z.string().min(3).max(64) });
/** COD reconciliation: mark cash collected (idempotent payment record). */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("finance");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid order" }, 400);
  try {
    const result = await withTransaction(async (client) => {
      const { rows } = await client.query(
        "SELECT total_paisa, payment_status, status FROM orders WHERE id = $1 FOR UPDATE",
        [parsed.data.orderId]);
      if (!rows[0]) throw new Error("Order not found");
      if (rows[0].status === "cancelled") throw new Error("Cancelled order has no COD to collect");
      const existing = await client.query(
        "SELECT id FROM payments WHERE order_id = $1 AND method='cod' AND status='collected'",
        [parsed.data.orderId]);
      if (existing.rows.length === 0)
        await client.query(
          "INSERT INTO payments (order_id, method, amount_paisa, status, actor) VALUES ($1,'cod',$2,'collected',$3)",
          [parsed.data.orderId, rows[0].total_paisa, gate.actor.user.email]);
      await client.query(
        "UPDATE orders SET payment_status = 'collected', updated_at = now() WHERE id = $1",
        [parsed.data.orderId]);
      return { alreadyRecorded: existing.rows.length > 0 };
    });
    await auditLog(gate.actor.user.email, "cod.collect", parsed.data.orderId);
    return json({ ok: true, ...result });
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/not found|Cancelled/i.test(m)) return json({ error: m }, 409);
    return serverError(err);
  }
}
