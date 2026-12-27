import { dbConfigured } from "@/lib/server/db";
import { listDeliveryAreas } from "@/lib/server/delivery-areas";
import { minOrderTotalPaisa } from "@/lib/delivery";
import { json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * Public per-location delivery info for checkout: only ACTIVE areas.
 * `configured` false (no active area / no DB) = legacy phone-confirmed
 * delivery; once true, checkout requires an area and unserved
 * districts are refused server-side.
 */
export async function GET() {
  const base = { minOrderTotalPaisa: minOrderTotalPaisa() };
  if (!dbConfigured) return json({ configured: false, areas: [], ...base });
  try {
    const areas = await listDeliveryAreas(true);
    return json({
      configured: areas.length > 0,
      areas: areas.map((a) => ({
        id: a.id, district: a.district, areaName: a.areaName,
        feePaisa: a.feePaisa, freeAbovePaisa: a.freeAbovePaisa,
        minOrderPaisa: a.minOrderPaisa, etaDays: a.etaDays,
        codAllowed: a.codAllowed, active: true, sortOrder: a.sortOrder,
        zoneId: a.zoneId, zoneName: a.zoneName,
      })),
      ...base,
    });
  } catch {
    return json({ configured: false, areas: [], ...base });
  }
}
