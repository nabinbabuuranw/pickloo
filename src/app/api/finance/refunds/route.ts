import { z } from "zod";
import { query, withTransaction } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { notify } from "@/lib/server/notifications";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
const schema = z.object({
  orderId: z.string().min(3).max(64),
  amountPaisa: z.number().int().min(1),
  reason: z.string().trim().min(2).max(500),
  gateway: z.enum(["cod", "esewa", "khalti", "fonepay"]).optional(),
  providerReference: z.string().trim().max(200).optional(),
  isManual: z.boolean().optional(),
}).refine((d) => d.isManual !== false || Boolean(d.providerReference?.trim()),
  { message: "Provider reference required for a gateway refund (or mark manual)" });
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("finance");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid refund" }, 400);
  try {
    const refund = await withTransaction(async (client) => {
      const { rows } = await client.query(
        "SELECT total_paisa, clerk_user_id, email FROM orders WHERE id = $1 FOR UPDATE",
        [parsed.data.orderId]);
      if (!rows[0]) throw new Error("Order not found");
      const prior = await client.query(
        "SELECT COALESCE(SUM(amount_paisa),0)::bigint AS total FROM refunds WHERE order_id = $1",
        [parsed.data.orderId]);
      if (Number(prior.rows[0].total) + parsed.data.amountPaisa > rows[0].total_paisa)
        throw new Error("Refund exceeds the order total.");
      const inserted = await client.query(
        `INSERT INTO refunds (order_id, amount_paisa, reason, actor, gateway, provider_reference, is_manual)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [parsed.data.orderId, parsed.data.amountPaisa, parsed.data.reason,
         gate.actor.user.email, parsed.data.gateway ?? "cod",
         parsed.data.providerReference ?? "",
         parsed.data.isManual ?? !parsed.data.providerReference]);
      return { refund: inserted.rows[0], cust: rows[0] };
    });
    await auditLog(gate.actor.user.email, "refund.record",
      `${parsed.data.orderId} ${parsed.data.amountPaisa}`);
    await notify({ clerkUserId: refund.cust.clerk_user_id, email: refund.cust.email,
      title: `Refund recorded for ${parsed.data.orderId}`,
      body: parsed.data.reason });
    return json({ refund: refund.refund }, 201);
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/not found|exceeds/i.test(m)) return json({ error: m }, 409);
    return serverError(err);
  }
}
