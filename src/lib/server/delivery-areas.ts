import { z } from "zod";
import { query, withTransaction } from "./db";
import { auditLog } from "./audit";
import {
  normaliseAreaInput, parseDeliveryAreaCsv, resolveAreaDelivery,
  type DeliveryArea, type DeliveryAreaInput, type ResolvedAreaDelivery,
} from "@/lib/delivery";
import { canonicalDistrict } from "@/lib/nepal-districts";
import { SITE } from "@/lib/site";

/**
 * Per-location delivery areas (Prompt 15) on the existing pg layer.
 * delivery_areas is the ONLY pricing source; delivery_zones is now an
 * optional grouping label. No areas are seeded — the owner enters
 * districts/areas/fees in /admin/shipping. While no area is active,
 * resolveDeliveryAreaForOrder keeps the legacy phone-confirmed flow
 * (see the decision note in src/lib/delivery.ts).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
function rowToArea(r: any): DeliveryArea {
  return {
    id: Number(r.id), district: r.district, areaName: r.area_name,
    feePaisa: Number(r.fee_paisa),
    freeAbovePaisa: r.free_above_paisa === null ? null : Number(r.free_above_paisa),
    minOrderPaisa: r.min_order_paisa === null ? null : Number(r.min_order_paisa),
    etaDays: r.eta_days === null ? null : Number(r.eta_days),
    codAllowed: Boolean(r.cod_allowed), active: Boolean(r.active),
    sortOrder: Number(r.sort_order ?? 0),
    zoneId: r.zone_id === null || r.zone_id === undefined ? null : Number(r.zone_id),
    zoneName: r.zone_name ?? "",
  };
}

export async function listDeliveryAreas(
  activeOnly = false,
): Promise<DeliveryArea[]> {
  const rows = await query(
    `SELECT * FROM delivery_areas ${activeOnly ? "WHERE active" : ""}
      ORDER BY district, sort_order, id`,
  );
  return rows.map(rowToArea);
}

export async function resolveDeliveryAreaForOrder(input: {
  district: string;
  areaId: number | null | undefined;
  subtotalPaisa: number;
  paymentMethod: string;
}): Promise<ResolvedAreaDelivery> {
  const areas = await listDeliveryAreas();
  return resolveAreaDelivery({ ...input, areas, supportPhone: SITE.phoneDisplay });
}

const AREA_COLUMNS = `district, area_name, fee_paisa, free_above_paisa,
  min_order_paisa, eta_days, cod_allowed, active, sort_order, zone_id, zone_name`;

function areaValues(v: DeliveryAreaInput): unknown[] {
  return [v.district, v.areaName, v.feePaisa, v.freeAbovePaisa,
    v.minOrderPaisa, v.etaDays, v.codAllowed, v.active, v.sortOrder,
    v.zoneId, v.zoneName];
}

function checked(input: DeliveryAreaInput): DeliveryAreaInput {
  const result = normaliseAreaInput(input);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

function duplicateError(err: any, v: DeliveryAreaInput): never {
  if (err?.code === "23505")
    throw new Error(`An area named "${v.areaName}" already exists in ${v.district}.`);
  throw err;
}

export async function createDeliveryArea(
  input: DeliveryAreaInput, actor: string,
): Promise<DeliveryArea> {
  const v = checked(input);
  const rows = await query(
    `INSERT INTO delivery_areas (${AREA_COLUMNS})
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    areaValues(v),
  ).catch((err) => duplicateError(err, v));
  const area = rowToArea(rows[0]);
  await auditLog(actor, "delivery-area.create",
    `${v.district} / ${v.areaName} (${v.active ? "active" : "inactive"})`,
    { entity: "delivery_area", entityId: String(area.id), after: { ...v } });
  return area;
}

export async function updateDeliveryArea(
  id: number, input: DeliveryAreaInput, actor: string,
): Promise<DeliveryArea | null> {
  const v = checked(input);
  const beforeRows = await query(
    "SELECT * FROM delivery_areas WHERE id = $1", [id]);
  if (!beforeRows[0]) return null;
  const rows = await query(
    `UPDATE delivery_areas SET district = $2, area_name = $3,
       fee_paisa = $4, free_above_paisa = $5, min_order_paisa = $6,
       eta_days = $7, cod_allowed = $8, active = $9, sort_order = $10,
       zone_id = $11, zone_name = $12, updated_at = now()
     WHERE id = $1 RETURNING *`,
    [id, ...areaValues(v)],
  ).catch((err) => duplicateError(err, v));
  const area = rowToArea(rows[0]);
  await auditLog(actor, "delivery-area.update",
    `${v.district} / ${v.areaName} (${v.active ? "active" : "inactive"})`,
    { entity: "delivery_area", entityId: String(id),
      before: { ...rowToArea(beforeRows[0]) }, after: { ...area } });
  return area;
}

export async function deleteDeliveryArea(
  id: number, actor: string,
): Promise<boolean> {
  const rows = await query(
    "DELETE FROM delivery_areas WHERE id = $1 RETURNING *", [id]);
  if (rows.length > 0) {
    const area = rowToArea(rows[0]);
    await auditLog(actor, "delivery-area.delete",
      `${area.district} / ${area.areaName}`,
      { entity: "delivery_area", entityId: String(id), before: { ...area } });
  }
  return rows.length > 0;
}

/**
 * Duplicate a district's whole rate card to another district chosen by
 * the admin. Existing (district, area) rows are skipped and counted —
 * never overwritten, never silent.
 */
export async function duplicateRateCard(
  fromDistrictRaw: string, toDistrictRaw: string, actor: string,
): Promise<{ created: number; skipped: number; fromDistrict: string; toDistrict: string }> {
  const fromDistrict = canonicalDistrict(fromDistrictRaw);
  const toDistrict = canonicalDistrict(toDistrictRaw);
  if (!fromDistrict) throw new Error(`Unknown district: ${fromDistrictRaw}.`);
  if (!toDistrict) throw new Error(`Unknown district: ${toDistrictRaw}.`);
  if (fromDistrict === toDistrict)
    throw new Error("Choose a different district to copy the rate card to.");
  const source = await query(
    "SELECT COUNT(*)::int AS n FROM delivery_areas WHERE district = $1",
    [fromDistrict]);
  if (source[0].n === 0)
    throw new Error(`${fromDistrict} has no delivery areas to copy.`);
  const inserted = await query(
    `INSERT INTO delivery_areas (${AREA_COLUMNS})
     SELECT $2, area_name, fee_paisa, free_above_paisa, min_order_paisa,
            eta_days, cod_allowed, active, sort_order, zone_id, zone_name
       FROM delivery_areas WHERE district = $1
     ON CONFLICT (district, area_name) DO NOTHING
     RETURNING id`,
    [fromDistrict, toDistrict],
  );
  const created = inserted.length;
  const skipped = source[0].n - created;
  await auditLog(actor, "delivery-area.duplicate-rate-card",
    `${fromDistrict} -> ${toDistrict}: ${created} created, ${skipped} skipped (already existed)`,
    { entity: "delivery_area", entityId: toDistrict });
  return { created, skipped, fromDistrict, toDistrict };
}

/**
 * Bulk paste / CSV import. All-or-nothing on parse errors: if any line
 * is invalid, NOTHING is imported and every line error is returned.
 * Rows that already exist in the DB are skipped and counted in the
 * result (reported, never silent, never overwritten).
 */
export async function importDeliveryAreasCsv(
  text: string, actor: string,
): Promise<{ created: number; skipped: number; errors: { line: number; message: string }[] }> {
  const { rows, errors } = parseDeliveryAreaCsv(text);
  if (errors.length > 0) return { created: 0, skipped: 0, errors };
  if (rows.length === 0)
    return { created: 0, skipped: 0,
      errors: [{ line: 0, message: "Nothing to import — paste at least one area line." }] };
  let created = 0;
  await withTransaction(async (client) => {
    for (const v of rows) {
      const result = await client.query(
        `INSERT INTO delivery_areas (${AREA_COLUMNS})
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (district, area_name) DO NOTHING RETURNING id`,
        areaValues(v) as never[],
      );
      if (result.rows.length > 0) created++;
    }
  });
  const skipped = rows.length - created;
  await auditLog(actor, "delivery-area.import",
    `${created} created, ${skipped} skipped (already existed), ${rows.length} lines`,
    { entity: "delivery_area" });
  return { created, skipped, errors: [] };
}

export const areaBodySchema = z.object({
  district: z.string().trim().min(2).max(60),
  areaName: z.string().trim().min(1).max(120),
  feePaisa: z.number().int().min(0),
  freeAbovePaisa: z.number().int().min(0).nullable(),
  minOrderPaisa: z.number().int().min(0).nullable(),
  etaDays: z.number().int().min(0).max(60).nullable(),
  codAllowed: z.boolean(),
  active: z.boolean(),
  sortOrder: z.number().int().min(-1000).max(1000).optional(),
  zoneId: z.number().int().positive().nullable().optional(),
  zoneName: z.string().max(120).optional(),
});
