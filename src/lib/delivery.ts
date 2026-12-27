/**
 * Delivery zones — SINGLE config structure (Phase 1).
 *
 * Owner has NOT yet confirmed served districts, fees, free-delivery
 * threshold, or dispatch days, so `zones` is intentionally EMPTY.
 * Never invent districts/fees here. While empty:
 *  - checkout keeps the current behaviour (free-text district,
 *    delivery charge confirmed by phone, fee 0 in totals);
 *  - cart/checkout/shipping say exactly that, honestly.
 * When the owner confirms, fill `zones` (and defaults) — checkout then
 * limits the district select to served zones and shows the real fee.
 * DB delivery_settings remains the admin-editable note/fee record; this
 * config is the launch source of truth for zones until an admin UI for
 * zones is approved.
 */
export interface DeliveryZone {
  /** District name exactly as shown in checkout select. */
  district: string;
  /** Delivery fee in paisa for this zone. */
  feePaisa: number;
  /** Free delivery at/above this subtotal (paisa); null = never free. */
  freeAbovePaisa: number | null;
  /** Typical dispatch time in days; null = not confirmed. */
  dispatchDays: number | null;
}

export interface DeliveryConfig {
  zones: DeliveryZone[];
  /** Default free-delivery threshold when a zone does not override. */
  freeAbovePaisa: number | null;
  /** Default dispatch days when a zone does not override. */
  dispatchDays: number | null;
}

export const DELIVERY_CONFIG: DeliveryConfig = {
  zones: [], // pending owner confirmation — do not invent
  freeAbovePaisa: null,
  dispatchDays: null,
};

export function deliveryConfigured(
  config: DeliveryConfig = DELIVERY_CONFIG,
): boolean {
  return config.zones.length > 0;
}

export function servedDistricts(
  config: DeliveryConfig = DELIVERY_CONFIG,
): string[] {
  return config.zones.map((z) => z.district);
}

export function zoneForDistrict(
  district: string,
  config: DeliveryConfig = DELIVERY_CONFIG,
): DeliveryZone | null {
  const wanted = district.trim().toLowerCase();
  return (
    config.zones.find((z) => z.district.toLowerCase() === wanted) ?? null
  );
}

/**
 * Fee for a district/subtotal in paisa, or null when delivery is not
 * configured / district not served (caller keeps phone-confirmed flow).
 */
export function deliveryFeePaisa(
  district: string,
  subtotalPaisa: number,
  config: DeliveryConfig = DELIVERY_CONFIG,
): number | null {
  const zone = zoneForDistrict(district, config);
  if (!zone) return null;
  const freeAbove = zone.freeAbovePaisa ?? config.freeAbovePaisa;
  if (freeAbove !== null && subtotalPaisa >= freeAbove) return 0;
  return zone.feePaisa;
}

export const DELIVERY_PENDING_LABEL = "Confirmed by phone";
export const DELIVERY_PENDING_NOTE =
  "Delivery charge is confirmed by phone after you place the order — no fee is added here.";
