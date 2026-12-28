import { z } from "zod";
import { requireModule } from "@/lib/server/rbac";
import { recordCodCollection } from "@/lib/server/cod";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
const schema = z.object({
  orderId: z.string().min(3).max(64),
  collectedPaisa: z.number().int().min(0).optional(),
});
/** COD reconciliation: shared recordCodCollection (idempotent). */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("finance");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid order" }, 400);
  try {
    const result = await recordCodCollection(
      parsed.data.orderId, gate.actor.user.email, parsed.data.collectedPaisa);
    return json({ ok: true, ...result });
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/not found|Cancelled|not Cash/i.test(m)) return json({ error: m }, 409);
    return serverError(err);
  }
}
