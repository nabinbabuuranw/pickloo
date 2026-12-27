import { z } from "zod";
import { withTransaction } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { notifyLowStockAlerts, recordRestock } from "@/lib/server/stock";
export const dynamic = "force-dynamic";

const schema = z.object({
  slug: z.string().min(2).max(100),
  quantity: z.number().int().min(1).max(100000),
  supplier: z.string().trim().min(1).max(200),
  // Cost per jar in paisa; optional — never invent a cost.
  unitCostPaisa: z.number().int().min(0).nullable().optional(),
  batch: z.string().trim().max(100).optional(),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  note: z.string().trim().max(500).optional(),
});

/**
 * Restock (Prompt 6): purchase record (supplier, qty, unit cost,
 * batch, expiry, actor) + 'restock' ledger movement, one transaction.
 */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("inventory");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success)
    return json({ error: "Invalid restock — check product, quantity and supplier." }, 400);
  try {
    const { purchase, change } = await withTransaction((client) =>
      recordRestock(client, {
        slug: parsed.data.slug, quantity: parsed.data.quantity,
        supplier: parsed.data.supplier,
        unitCostPaisa: parsed.data.unitCostPaisa ?? null,
        batch: parsed.data.batch, expiryDate: parsed.data.expiryDate ?? null,
        note: parsed.data.note, actor: gate.actor.user.email,
      }));
    await notifyLowStockAlerts([change.alert]).catch(() => undefined);
    await auditLog(gate.actor.user.email, "stock.restock",
      `${parsed.data.slug} +${parsed.data.quantity} from ${parsed.data.supplier}`);
    return json({ purchase, stock: change.after });
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/not found/i.test(m)) return json({ error: m }, 404);
    return serverError(err);
  }
}
