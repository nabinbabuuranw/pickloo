import { z } from "zod";
import { guardDb, json, readJson } from "@/lib/server/http";
import { query } from "@/lib/server/db";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
import { CHECKOUT_EVENTS, userAgentClass } from "@/lib/checkout-events";

export const dynamic = "force-dynamic";
const bodySchema = z.object({
  attemptId: z.string().min(8).max(64),
  event: z.enum(CHECKOUT_EVENTS),
  paymentMethod: z.string().max(20).optional().default(""),
  itemCount: z.number().int().min(0).max(999).optional().default(0),
  subtotalPaisa: z.number().int().min(0).max(100_000_000).optional().default(0),
}).strict();

/** Funnel counter intake. No PII fields exist in the schema (strict). */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const limit = rateLimit(clientKey(req, "checkout-events"), 60, 10 * 60 * 1000);
  if (!limit.ok) return json({ error: "Too many events." }, 429);
  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid event" }, 400);
  const d = parsed.data;
  await query(
    `INSERT INTO checkout_events (attempt_id, event, payment_method, item_count, subtotal_paisa, user_agent_class)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [d.attemptId, d.event, d.paymentMethod, d.itemCount, d.subtotalPaisa,
     userAgentClass(req.headers.get("user-agent") ?? "")],
  ).catch(() => undefined); // funnel must never break checkout
  return json({ ok: true }, 201);
}
