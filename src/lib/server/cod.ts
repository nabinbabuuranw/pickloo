import { withTransaction } from "./db";
import { auditLog } from "./audit";

/**
 * Record cash collected for a COD order. Amount written at collection time,
 * never recomputed. Idempotent: second call adds no second payments row.
 * Shared by finance reconciliation and staff delivery outcome.
 */
export async function recordCodCollection(
  orderId: string,
  actor: string,
  collectedPaisa?: number,
): Promise<{ alreadyRecorded: boolean; collectedPaisa: number }> {
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      "SELECT total_paisa, payment_status, status, payment_method FROM orders WHERE id = $1 FOR UPDATE",
      [orderId]);
    if (!rows[0]) throw new Error("Order not found");
    if (rows[0].status === "cancelled") throw new Error("Cancelled order has no COD to collect");
    if (rows[0].payment_method !== "cod") throw new Error("This order is not Cash on Delivery");
    const amount = collectedPaisa ?? rows[0].total_paisa;
    const existing = await client.query(
      "SELECT id, amount_paisa FROM payments WHERE order_id = $1 AND method = 'cod' AND status = 'collected'",
      [orderId]);
    if (existing.rows.length === 0)
      await client.query(
        "INSERT INTO payments (order_id, method, amount_paisa, status, actor) VALUES ($1, 'cod', $2, 'collected', $3)",
        [orderId, amount, actor]);
    await client.query(
      "UPDATE orders SET payment_status = 'collected', updated_at = now() WHERE id = $1", [orderId]);
    return {
      alreadyRecorded: existing.rows.length > 0,
      collectedPaisa: existing.rows[0]?.amount_paisa ?? amount,
    };
  });
  await auditLog(actor, "cod.collect", orderId);
  return result;
}
