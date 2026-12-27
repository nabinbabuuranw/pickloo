import { z } from "zod";
import { withTransaction } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import {
  applyStockChange, notifyLowStockAlerts, type LowStockAlert,
} from "@/lib/server/stock";
export const dynamic = "force-dynamic";

const schema = z.object({
  items: z.array(z.object({
    slug: z.string().min(2).max(100),
    delta: z.number().int().min(-100000).max(100000)
      .refine((d) => d !== 0, "Adjustment must be non-zero"),
  })).min(1).max(100),
  reason: z.string().trim().min(2).max(300),
  kind: z.enum(["manual", "damage", "correction"]).optional(),
  note: z.string().trim().max(500).optional(),
});

/**
 * Bulk adjustment with one shared reason/kind (Prompt 6).
 * All-or-nothing: any invalid row rolls the whole batch back, so the
 * ledger never shows a half-applied count.
 */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("inventory");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid bulk adjustment" }, 400);
  const kind = parsed.data.kind ?? "manual";
  if (kind === "damage" && parsed.data.items.some((i) => i.delta >= 0))
    return json({ error: "Damage adjustment must remove stock (negative quantities)." }, 400);
  const slugs = parsed.data.items.map((i) => i.slug);
  if (new Set(slugs).size !== slugs.length)
    return json({ error: "Each product can appear only once per bulk adjustment." }, 400);
  try {
    const alerts: LowStockAlert[] = [];
    const changes = await withTransaction(async (client) => {
      const results = [];
      for (const item of parsed.data.items) {
        const change = await applyStockChange(client, {
          slug: item.slug, delta: item.delta, kind,
          reason: parsed.data.reason, note: parsed.data.note,
          actor: gate.actor.user.email,
        });
        if (change.alert) alerts.push(change.alert);
        results.push({ slug: change.slug, before: change.before,
          after: change.after, delta: change.delta });
      }
      return results;
    });
    await notifyLowStockAlerts(alerts).catch(() => undefined);
    await auditLog(gate.actor.user.email, "stock.bulk-adjust",
      `${changes.map((c) => `${c.slug} ${c.delta > 0 ? "+" : ""}${c.delta}`).join(", ")} (${kind}): ${parsed.data.reason}`);
    return json({ changes });
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/not found|Only|not set|non-zero/i.test(m)) return json({ error: m }, 409);
    return serverError(err);
  }
}
