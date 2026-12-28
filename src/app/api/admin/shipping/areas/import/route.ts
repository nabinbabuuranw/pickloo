import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { importDeliveryAreasCsv } from "@/lib/server/delivery-areas";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ csv: z.string().min(1).max(100_000) });

/**
 * Bulk paste / CSV import. Any invalid line => nothing imported and
 * per-line errors returned (400 with `errors`); existing rows are
 * skipped and counted in the success result.
 */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Paste the area lines first." }, 400);
  try {
    const result = await importDeliveryAreasCsv(parsed.data.csv, gate.user.email);
    if (result.errors.length === 0)
      await auditLog(gate.user.email, "shipping.areas.import",
        `${result.created ?? 0} created, ${result.skipped ?? 0} skipped`,
        { entity: "delivery_area", actorRole: "super_admin" });
    return json(result, result.errors.length > 0 ? 400 : 200);
  } catch (err) { return serverError(err); }
}
