import { z } from "zod";
import { query, withTransaction } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { adjustedStock, isLowStock, toCsv } from "@/lib/roles";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("inventory");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    const products = await query("SELECT * FROM products ORDER BY weight_grams, name");
    if (new URL(req.url).searchParams.get("format") === "csv") {
      const csv = toCsv(
        ["sku","slug","name","weight_grams","price_npr","stock","active"],
        products.map((p: any) => [p.sku, p.slug, p.name, p.weight_grams,
          (p.price_paisa / 100).toFixed(2), p.stock, String(p.is_active)]));
      return new Response(csv, { headers: {
        "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=pickloo-inventory.csv" } });
    }
    const movements = await query(
      "SELECT * FROM stock_movements ORDER BY created_at DESC LIMIT 100");
    return json({ products, movements,
      lowStock: products.filter((p: any) => isLowStock(p.stock)) });
  } catch (err) { return serverError(err); }
}
const schema = z.object({
  slug: z.string().min(2).max(100),
  delta: z.number().int().min(-100000).max(100000),
  reason: z.string().trim().min(2).max(300),
  sku: z.string().trim().max(60).optional(),
});
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("inventory");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid stock adjustment" }, 400);
  try {
    const product = await withTransaction(async (client) => {
      const { rows } = await client.query(
        "SELECT * FROM products WHERE slug = $1 FOR UPDATE", [parsed.data.slug]);
      if (!rows[0]) throw new Error("Product not found");
      const result = adjustedStock(rows[0].stock, parsed.data.delta);
      if (!result.ok) throw new Error(result.error);
      const upd = await client.query(
        "UPDATE products SET stock = $2, sku = COALESCE($3, sku), updated_at = now() WHERE slug = $1 RETURNING *",
        [parsed.data.slug, result.stock, parsed.data.sku ?? null]);
      await client.query(
        "INSERT INTO stock_movements (product_slug, delta, stock_after, reason, actor) VALUES ($1,$2,$3,$4,$5)",
        [parsed.data.slug, parsed.data.delta, result.stock, parsed.data.reason,
         gate.actor.user.email]);
      return upd.rows[0];
    });
    await auditLog(gate.actor.user.email, "stock.adjust",
      `${parsed.data.slug} ${parsed.data.delta > 0 ? "+" : ""}${parsed.data.delta}: ${parsed.data.reason}`);
    return json({ product });
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (/not found|Only|not set|non-zero/i.test(m)) return json({ error: m }, 409);
    return serverError(err);
  }
}
