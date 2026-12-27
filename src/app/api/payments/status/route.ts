import { z } from "zod";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { verifyAttempt } from "@/lib/server/payments";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
export const dynamic = "force-dynamic";
const schema = z.object({ attemptId: z.string().uuid() });
/** Poll/verify an attempt (Fonepay QR, retry check). Server-to-server only. */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const limit = rateLimit(clientKey(req, "payment-status"), 30, 10 * 60 * 1000);
  if (!limit.ok) return json({ error: "Too many checks. Please wait." }, 429);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid payment attempt" }, 400);
  try {
    const outcome = await verifyAttempt(parsed.data.attemptId);
    return json({ state: outcome.outcome, orderId: outcome.orderId });
  } catch (err) {
    if (err instanceof Error && /not found/i.test(err.message))
      return json({ error: "Payment attempt not found" }, 404);
    return serverError(err);
  }
}
