import { z } from "zod";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { verifyAttempt } from "@/lib/server/payments";
import { query } from "@/lib/server/db";
import { normaliseNepalMobile } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
export const dynamic = "force-dynamic";
const schema = z.object({ attemptId: z.string().uuid(), orderId: z.string().min(1), phone: z.string().min(7) });
/** Poll/verify an attempt (Fonepay QR, retry check). Server-to-server only. */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const limit = rateLimit(clientKey(req, "payment-status"), 30, 10 * 60 * 1000);
  if (!limit.ok) return json({ error: "Too many checks. Please wait." }, 429);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid payment attempt" }, 400);
  try {
    const rows = await query(
      `SELECT o.phone FROM payment_attempts a JOIN orders o ON o.id = a.order_id
       WHERE a.id = $1 AND a.order_id = $2`,
      [parsed.data.attemptId, parsed.data.orderId]);
    const phone = normaliseNepalMobile(parsed.data.phone);
    if (rows.length === 0 || !phone ||
        normaliseNepalMobile(String(rows[0].phone)) !== phone)
      return json({ error: "Payment attempt not found" }, 404);
    const outcome = await verifyAttempt(parsed.data.attemptId);
    return json({ state: outcome.outcome, orderId: outcome.orderId });
  } catch (err) {
    if (err instanceof Error && /not found/i.test(err.message))
      return json({ error: "Payment attempt not found" }, 404);
    return serverError(err);
  }
}
