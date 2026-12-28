import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { withTransaction } from "@/lib/server/db";
import {
  allocatePreorderItem, listPreorders, notifyLowStockAlerts,
} from "@/lib/server/stock";
import { auditLog } from "@/lib/server/audit";

export const dynamic = "force-dynamic";

/** Admin pre-order queue (pending first, earliest dispatch first). */
export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  try {
    return json({ preorders: await listPreorders() });
  } catch (err) {
    return serverError(err);
  }
}

const allocateSchema = z.object({ itemId: z.number().int().positive() });

/**
 * Allocate arrived stock to one pre-order line — exactly once.
 * Repeating the call is a no-op (alreadyAllocated), never a second
 * deduction. Insufficient/unknown stock refuses with a clear error.
 */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  const parsed = allocateSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid pre-order line" }, 400);
  try {
    const result = await withTransaction((client) =>
      allocatePreorderItem(client, {
        itemId: parsed.data.itemId,
        actor: admin.user.email || "admin",
      }));
    if (result.alert)
      await notifyLowStockAlerts([result.alert]).catch(() => undefined);
    if (result.allocated)
      await auditLog(admin.user.email, "preorder.allocate",
        `${result.orderId} ${result.slug} ×${result.quantity}`, {
          entity: "order", entityId: result.orderId, actorRole: "super_admin",
        });
    return json({
      allocated: result.allocated,
      alreadyAllocated: result.alreadyAllocated,
      orderId: result.orderId,
      stockAfter: result.stockAfter,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/not found/i.test(message)) return json({ error: message }, 404);
    if (/not a pre-order|Cannot allocate|not counted|Restock first/i.test(message))
      return json({ error: message }, 409);
    return serverError(err);
  }
}
