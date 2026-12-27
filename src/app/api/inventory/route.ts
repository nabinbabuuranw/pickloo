import { z } from "zod";
import { query, withTransaction } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { toCsv } from "@/lib/roles";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import {
  applyStockChange, getInventoryOverview, getStockHistory, setStockLevel,
  notifyLowStockAlerts,
} from "@/lib/server/stock";
export const dynamic = "force-dynamic";

/**
 * Inventory (Prompt 6): per-variant stock/threshold/status, last
 * movement, last restock, 30-day sold + days cover (report), recent
 * movements/purchases. ?slug= returns that variant's full history.
 * ?format=csv exports the report. stock NULL = not counted.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export async function GET(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("inventory");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    const params = new URL(req.url).searchParams;
    const slug = params.get("slug");
    if (slug) return json(await getStockHistory(slug));
    const overview = await getInventoryOverview();
    if (params.get("format") === "csv") {
      const csv = toCsv(
        ["sku", "slug", "name", "weight_grams", "price_npr", "stock",
          "low_stock_threshold", "status", "sold_30d", "days_cover",
          "last_restock_at", "last_restock_supplier", "last_unit_cost_npr",
          "active"],
        overview.products.map((p: any) => [p.sku, p.slug, p.name,
          p.weight_grams, (p.price_paisa / 100).toFixed(2), p.stock,
          p.low_stock_threshold, p.status, p.sold30, p.daysCover,
          p.last_restock_at ? new Date(p.last_restock_at).toISOString() : "",
          p.last_restock_supplier ?? "",
          p.last_unit_cost_paisa !== null && p.last_unit_cost_paisa !== undefined
            ? (p.last_unit_cost_paisa / 100).toFixed(2) : "",
          String(p.is_active)]));
      return new Response(csv, { headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": "attachment; filename=pickloo-inventory.csv" } });
    }
    return json(overview);
  } catch (err) { return serverError(err); }
}

const adjustSchema = z.object({
  slug: z.string().min(2).max(100),
  delta: z.number().int().min(-100000).max(100000).optional(),
  setTo: z.number().int().min(0).max(100000).optional(),
  reason: z.string().trim().min(2).max(300),
  kind: z.enum(["manual", "damage", "correction"]).optional(),
  note: z.string().trim().max(500).optional(),
  sku: z.string().trim().max(60).optional(),
});

/** Single adjustment — ledger movement via server/stock, alert on crossing. */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("inventory");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = adjustSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid stock adjustment" }, 400);
  const kind = parsed.data.kind ?? "manual";
  if ((parsed.data.delta === undefined) === (parsed.data.setTo === undefined))
    return json({ error: "Send either an adjustment (delta) or an absolute level (setTo), not both." }, 400);
  if (kind === "damage" && (parsed.data.delta ?? 0) >= 0)
    return json({ error: "Damage adjustment must remove stock (negative quantity)." }, 400);
  try {
    const { product, alert } = await withTransaction(async (client) => {
      const change = parsed.data.setTo !== undefined
        ? await setStockLevel(client, {
            slug: parsed.data.slug, stock: parsed.data.setTo,
            kind: "correction", reason: parsed.data.reason,
            note: parsed.data.note, actor: gate.actor.user.email,
          }) ?? { alert: null }
        : await applyStockChange(client, {
            slug: parsed.data.slug, delta: parsed.data.delta as number, kind,
            reason: parsed.data.reason, note: parsed.data.note,
            actor: gate.actor.user.email,
          });
      if (parsed.data.sku !== undefined)
        await client.query(
          "UPDATE products SET sku = $2 WHERE slug = $1",
          [parsed.data.slug, parsed.data.sku]);
      const rows = await client.query(
        "SELECT * FROM products WHERE slug = $1", [parsed.data.slug]);
      return { product: rows.rows[0], alert: change.alert };
    });
    await notifyLowStockAlerts([alert]).catch(() => undefined);
    await auditLog(gate.actor.user.email, "stock.adjust",
      parsed.data.setTo !== undefined
        ? `${parsed.data.slug} set to ${parsed.data.setTo}: ${parsed.data.reason}`
        : `${parsed.data.slug} ${(parsed.data.delta ?? 0) > 0 ? "+" : ""}${parsed.data.delta} (${kind}): ${parsed.data.reason}`);
    return json({ product });
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/not found|Only|not set|non-zero/i.test(m)) return json({ error: m }, 409);
    return serverError(err);
  }
}

const thresholdSchema = z.object({
  slug: z.string().min(2).max(100),
  lowStockThreshold: z.number().int().min(0).max(100000),
});

/** Per-variant low-stock threshold (not a stock movement). */
export async function PATCH(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("inventory");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = thresholdSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid threshold" }, 400);
  try {
    const rows = await query(
      `UPDATE products SET low_stock_threshold = $2, updated_at = now()
        WHERE slug = $1 RETURNING *`,
      [parsed.data.slug, parsed.data.lowStockThreshold]);
    if (!rows[0]) return json({ error: "Product not found" }, 404);
    await auditLog(gate.actor.user.email, "stock.threshold",
      `${parsed.data.slug} threshold=${parsed.data.lowStockThreshold}`);
    return json({ product: rows[0] });
  } catch (err) { return serverError(err); }
}
