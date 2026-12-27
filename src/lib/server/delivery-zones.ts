import { z } from "zod";
import { query } from "./db";
import { auditLog } from "./audit";
import {
  normaliseZoneInput, type DbDeliveryZone,
} from "@/lib/delivery";

/**
 * DB delivery zones on the existing pg layer (zip-core replace).
 * Since Prompt 15 zones are an optional GROUPING label only —
 * per-location delivery areas (delivery-areas.ts) are the only
 * pricing source. Zone fees no longer price orders; existing zone
 * fees were backfilled into areas once (see db.ts).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
function rowToZone(r: any): DbDeliveryZone {
  return {
    id: Number(r.id), name: r.name, areas: r.areas ?? "",
    districts: Array.isArray(r.districts) ? r.districts : [],
    feePaisa: r.fee_paisa === null ? null : Number(r.fee_paisa),
    freeAbovePaisa: r.free_above_paisa === null ? null : Number(r.free_above_paisa),
    isActive: Boolean(r.is_active), sortOrder: Number(r.sort_order ?? 0),
  };
}

export async function listDeliveryZones(
  activeOnly = false,
): Promise<DbDeliveryZone[]> {
  const rows = await query(
    `SELECT * FROM delivery_zones ${activeOnly ? "WHERE is_active" : ""}
      ORDER BY sort_order, id`,
  );
  return rows.map(rowToZone);
}

export interface ZoneInput {
  name: string; areas?: string; districts: string[];
  feePaisa: number | null; freeAbovePaisa: number | null;
  isActive: boolean; sortOrder?: number;
}

export async function createDeliveryZone(
  input: ZoneInput, actor: string,
): Promise<DbDeliveryZone> {
  const checked = normaliseZoneInput(input);
  if (!checked.ok) throw new Error(checked.error);
  const v = checked.value;
  const rows = await query(
    `INSERT INTO delivery_zones (name, areas, districts, fee_paisa,
       free_above_paisa, is_active, sort_order)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [v.name, v.areas, v.districts, v.feePaisa, v.freeAbovePaisa,
     v.isActive, v.sortOrder],
  ).catch((err: any) => {
    if (err?.code === "23505")
      throw new Error(`A zone named "${v.name}" already exists.`);
    throw err;
  });
  await auditLog(actor, "delivery-zone.create", v.name);
  return rowToZone(rows[0]);
}

export async function updateDeliveryZone(
  id: number, input: ZoneInput, actor: string,
): Promise<DbDeliveryZone | null> {
  const checked = normaliseZoneInput(input);
  if (!checked.ok) throw new Error(checked.error);
  const v = checked.value;
  const rows = await query(
    `UPDATE delivery_zones SET name = $2, areas = $3, districts = $4,
       fee_paisa = $5, free_above_paisa = $6, is_active = $7,
       sort_order = $8, updated_at = now()
     WHERE id = $1 RETURNING *`,
    [id, v.name, v.areas, v.districts, v.feePaisa, v.freeAbovePaisa,
     v.isActive, v.sortOrder],
  ).catch((err: any) => {
    if (err?.code === "23505")
      throw new Error(`A zone named "${v.name}" already exists.`);
    throw err;
  });
  if (!rows[0]) return null;
  await auditLog(actor, "delivery-zone.update",
    `${v.name} (${v.isActive ? "active" : "inactive"})`);
  return rowToZone(rows[0]);
}

export async function deleteDeliveryZone(
  id: number, actor: string,
): Promise<boolean> {
  const rows = await query(
    "DELETE FROM delivery_zones WHERE id = $1 RETURNING name", [id]);
  if (rows.length > 0)
    await auditLog(actor, "delivery-zone.delete", rows[0].name);
  return rows.length > 0;
}

export const zoneBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  areas: z.string().max(500).optional(),
  districts: z.array(z.string().trim().min(2).max(60)).max(77),
  feePaisa: z.number().int().min(0).nullable(),
  freeAbovePaisa: z.number().int().min(0).nullable(),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(-1000).max(1000).optional(),
});
