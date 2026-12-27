import { dbConfigured } from "@/lib/server/db";
import { listDeliveryZones } from "@/lib/server/delivery-zones";
import { minOrderTotalPaisa } from "@/lib/delivery";
import { PAYMENT_METHODS } from "@/lib/validation";
import { json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * Public delivery info for checkout: only ACTIVE zones. `configured`
 * false (no active zone / no DB) = phone-confirmed delivery, as today.
 */
export async function GET() {
  const base = {
    minOrderTotalPaisa: minOrderTotalPaisa(),
    paymentMethods: PAYMENT_METHODS.map((m) => ({
      id: m.id, label: m.label, available: m.available,
    })),
  };
  if (!dbConfigured) return json({ configured: false, zones: [], ...base });
  try {
    const zones = await listDeliveryZones(true);
    return json({
      configured: zones.length > 0,
      zones: zones.map((z) => ({
        name: z.name, areas: z.areas, districts: z.districts,
        feePaisa: z.feePaisa, freeAbovePaisa: z.freeAbovePaisa,
      })),
      ...base,
    });
  } catch {
    return json({ configured: false, zones: [], ...base });
  }
}
