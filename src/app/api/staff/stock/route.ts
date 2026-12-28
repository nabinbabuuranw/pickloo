import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { guardDb, json, serverError } from "@/lib/server/http";
import { LOW_STOCK_THRESHOLD } from "@/lib/roles";
export const dynamic = "force-dynamic";

/** Read-only stock for staff. No prices, no adjustments. */
export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("staff");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    const rows = await query(
      `SELECT slug, name, weight_grams, stock FROM products
        WHERE is_active ORDER BY name, weight_grams`);
    return json({
      threshold: LOW_STOCK_THRESHOLD,
      products: rows.map((p: any) => ({
        slug: p.slug,
        name: p.name,
        weightGrams: p.weight_grams,
        stock: p.stock,
        low: p.stock !== null && p.stock <= LOW_STOCK_THRESHOLD,
      })),
    });
  } catch (err) { return serverError(err); }
}
