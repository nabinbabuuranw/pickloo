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
 * DB zones (delivery_zones, /admin/zones) are now the source of truth
 * once the owner activates one — see resolveDbDelivery below. This
 * static config stays empty and only backs the demo checkout.
 */

import { canonicalDistrict, normaliseDistrict } from "./nepal-districts";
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

/* ------------------------------------------------------------------ */
/* DB delivery zones (zip-core replace, 2026-12-27)                    */
/*                                                                     */
/* The owner manages zones in /admin/zones (delivery_zones table).     */
/* Behaviour, deliberately different from the zip core in one way:    */
/* while NO zone is active, checkout keeps today's live behaviour      */
/* (any district, charge confirmed by phone) instead of refusing       */
/* every order. The moment the owner activates a zone, only districts */
/* covered by an active zone can order, and the zone fee (or free-     */
/* delivery threshold) is charged server-side. A null fee on an        */
/* active zone still means "confirmed by phone".                       */
/* ------------------------------------------------------------------ */

export interface DbDeliveryZone {
  id: number;
  name: string;
  areas: string;
  districts: string[];
  /** Null = fee not decided yet; confirmed by phone. */
  feePaisa: number | null;
  /** Subtotal (paisa) at/above which delivery is free; null = never. */
  freeAbovePaisa: number | null;
  isActive: boolean;
  sortOrder: number;
}

export type DeliveryFeeStatus = "phone" | "charged" | "free";

export interface ResolvedDelivery {
  /** True once at least one zone is active (district gate applies). */
  configured: boolean;
  zone: DbDeliveryZone | null;
  /** Fee charged online in paisa (0 when phone-confirmed or free). */
  feePaisa: number;
  status: DeliveryFeeStatus;
  /** Set when configured but the district is not served. */
  error: string;
}

export function resolveDbDelivery(
  district: string,
  subtotalPaisa: number,
  zones: DbDeliveryZone[],
  supportPhone = "",
): ResolvedDelivery {
  const active = zones.filter((z) => z.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  if (active.length === 0)
    return { configured: false, zone: null, feePaisa: 0, status: "phone", error: "" };
  const wanted = normaliseDistrict(district);
  const zone = active.find((z) =>
    z.districts.some((d) => normaliseDistrict(d) === wanted)) ?? null;
  if (!zone)
    return {
      configured: true, zone: null, feePaisa: 0, status: "phone",
      error: `We do not deliver to ${district.trim()} yet.` +
        (supportPhone ? ` Call or message ${supportPhone} and we will arrange it.` : ""),
    };
  if (zone.feePaisa === null)
    return { configured: true, zone, feePaisa: 0, status: "phone", error: "" };
  if (zone.freeAbovePaisa !== null && subtotalPaisa >= zone.freeAbovePaisa)
    return { configured: true, zone, feePaisa: 0, status: "free", error: "" };
  return { configured: true, zone, feePaisa: zone.feePaisa, status: "charged", error: "" };
}

/** Minimum order subtotal from MIN_ORDER_TOTAL (rupees); 0 = no minimum. */
export function minOrderTotalPaisa(
  env: Record<string, string | undefined> = process.env,
): number {
  const rupees = Number(env.MIN_ORDER_TOTAL ?? "0");
  if (!Number.isFinite(rupees) || rupees <= 0) return 0;
  return Math.round(rupees * 100);
}

export function minOrderError(
  subtotalPaisa: number,
  env: Record<string, string | undefined> = process.env,
): string {
  const min = minOrderTotalPaisa(env);
  if (min > 0 && subtotalPaisa < min)
    return `Minimum order is Rs. ${(min / 100).toLocaleString("en-IN")}. Add another jar to continue.`;
  return "";
}

/**
 * Validate/normalise an admin zone payload. Districts must be real
 * Nepal districts (canonicalised, de-duplicated); an active zone must
 * cover at least one district. Fees are paisa or null (phone).
 */
export function normaliseZoneInput(input: {
  name: string; areas?: string; districts: string[];
  feePaisa: number | null; freeAbovePaisa: number | null;
  isActive: boolean; sortOrder?: number;
}): { ok: true; value: Omit<DbDeliveryZone, "id"> } | { ok: false; error: string } {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 120)
    return { ok: false, error: "Zone name must be 2–120 characters." };
  const districts: string[] = [];
  for (const raw of input.districts) {
    const canonical = canonicalDistrict(raw);
    if (!canonical)
      return { ok: false, error: `Unknown district: ${raw}. Pick from the district list.` };
    if (!districts.includes(canonical)) districts.push(canonical);
  }
  if (input.isActive && districts.length === 0)
    return { ok: false, error: "An active zone must cover at least one district." };
  for (const [label, v] of [["Delivery fee", input.feePaisa],
    ["Free-delivery threshold", input.freeAbovePaisa]] as const) {
    if (v !== null && (!Number.isInteger(v) || v < 0))
      return { ok: false, error: `${label} must be a whole number of paisa, or blank.` };
  }
  return {
    ok: true,
    value: {
      name, areas: (input.areas ?? "").trim().slice(0, 500), districts,
      feePaisa: input.feePaisa, freeAbovePaisa: input.freeAbovePaisa,
      isActive: input.isActive,
      sortOrder: Number.isInteger(input.sortOrder) ? Number(input.sortOrder) : 0,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Per-location delivery areas (Prompt 15, 2026-12-28)                 */
/*                                                                     */
/* delivery_areas is the ONLY pricing source: one row per              */
/* (district, area) with its own fee / free-above / min-order / ETA /  */
/* COD flag, entered by the owner in /admin/shipping. delivery_zones   */
/* stays as an optional grouping label only (zone_id / zone_name on    */
/* the area) — zone fees no longer price orders.                       */
/*                                                                     */
/* Legacy decision (documented, deliberate): while NO active area      */
/* exists anywhere, checkout keeps the phone-confirmed flow (fee 0,    */
/* status "phone") so the live shop never dead-ends before the owner   */
/* enters data. The moment any area is active, an area selection is    */
/* required and districts with no active area are refused (unserved).  */
/* An explicitly submitted area id that is missing/inactive/mismatched */
/* is always refused, even in legacy mode (stale or tampered client).  */
/* ------------------------------------------------------------------ */

export interface DeliveryArea {
  id: number;
  district: string;
  areaName: string;
  /** Fee charged online in paisa (owner-entered; 0 = free delivery). */
  feePaisa: number;
  /** Subtotal (paisa) at/above which delivery is free; null = never. */
  freeAbovePaisa: number | null;
  /** Minimum subtotal (paisa) for this area; null = no minimum. */
  minOrderPaisa: number | null;
  /** Typical delivery time in days; null = not confirmed. */
  etaDays: number | null;
  codAllowed: boolean;
  active: boolean;
  sortOrder: number;
  /** Optional grouping zone (delivery_zones); never used for pricing. */
  zoneId: number | null;
  zoneName: string;
}

export type DeliveryAreaInput = Omit<DeliveryArea, "id">;

export interface ResolvedAreaDelivery {
  /** True once at least one area is active (area gate applies). */
  configured: boolean;
  area: DeliveryArea | null;
  feePaisa: number;
  status: DeliveryFeeStatus;
  /** Set when the order must be refused (unserved / invalid area). */
  error: string;
}

const rs = (paisa: number) => `Rs. ${(paisa / 100).toLocaleString("en-IN")}`;

/**
 * Resolve delivery for an order from area rows ONLY. The client sends
 * an area id, never a fee — fee/free-above/min-order/COD all come from
 * the row. Pure: unit-tested, shared by checkout preview and server.
 */
export function resolveAreaDelivery(input: {
  district: string;
  areaId: number | null | undefined;
  subtotalPaisa: number;
  paymentMethod?: string;
  areas: DeliveryArea[];
  supportPhone?: string;
}): ResolvedAreaDelivery {
  const { district, subtotalPaisa, areas } = input;
  const paymentMethod = input.paymentMethod ?? "cod";
  const active = areas.filter((a) => a.active);
  const phone = input.supportPhone
    ? ` Call or message ${input.supportPhone} and we will arrange it.` : "";
  const refuse = (error: string): ResolvedAreaDelivery => ({
    configured: active.length > 0, area: null, feePaisa: 0,
    status: "phone", error,
  });

  if (input.areaId !== null && input.areaId !== undefined) {
    const area = areas.find((a) => a.id === input.areaId) ?? null;
    if (!area)
      return refuse("That delivery area is not available. Please choose your delivery area again.");
    if (!area.active)
      return refuse(`Delivery to ${area.areaName}, ${area.district} is not available right now.${phone}`);
    if (normaliseDistrict(area.district) !== normaliseDistrict(district))
      return refuse(`The selected delivery area is in ${area.district}, not ${district.trim()}. Please choose the area for your district.`);
    if (area.minOrderPaisa !== null && subtotalPaisa < area.minOrderPaisa)
      return refuse(`Minimum order for ${area.areaName}, ${area.district} is ${rs(area.minOrderPaisa)}. Add another jar to continue.`);
    if (paymentMethod === "cod" && !area.codAllowed)
      return refuse(`Cash on Delivery is not available in ${area.areaName}, ${area.district}. Please pay online or call us.${phone}`);
    if (area.feePaisa === 0 ||
        (area.freeAbovePaisa !== null && subtotalPaisa >= area.freeAbovePaisa))
      return { configured: true, area, feePaisa: 0, status: "free", error: "" };
    return { configured: true, area, feePaisa: area.feePaisa, status: "charged", error: "" };
  }

  // No area selected: legacy phone-confirmed flow only while nothing
  // is configured anywhere (see decision note above).
  if (active.length === 0)
    return { configured: false, area: null, feePaisa: 0, status: "phone", error: "" };
  const served = active.some(
    (a) => normaliseDistrict(a.district) === normaliseDistrict(district));
  if (!served)
    return refuse(`We do not deliver to ${district.trim()} yet.${phone}`);
  return refuse("Please select your delivery area to see the delivery charge.");
}

/** Districts that have at least one active area, sorted. */
export function servedAreaDistricts(areas: DeliveryArea[]): string[] {
  return [...new Set(areas.filter((a) => a.active).map((a) => a.district))]
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Coverage warnings for admin: districts with areas but none active
 * (orders there are refused once configured), and districts with no
 * area at all (unserved once configured).
 */
export function areaCoverageWarnings(
  areas: DeliveryArea[], allDistricts: string[],
): { inactiveOnly: string[]; unserved: string[]; zeroFee: string[] } {
  const withAreas = new Set(areas.map((a) => a.district));
  const withActive = new Set(servedAreaDistricts(areas));
  return {
    inactiveOnly: [...withAreas].filter((d) => !withActive.has(d)).sort(),
    unserved: allDistricts.filter((d) => !withAreas.has(d)),
    zeroFee: areas.filter((a) => a.active && a.feePaisa === 0)
      .map((a) => `${a.district} / ${a.areaName}`).sort(),
  };
}

/** Validate/normalise an admin area payload. District must be real. */
export function normaliseAreaInput(input: {
  district: string; areaName: string; feePaisa: number;
  freeAbovePaisa: number | null; minOrderPaisa: number | null;
  etaDays: number | null; codAllowed: boolean; active: boolean;
  sortOrder?: number; zoneId?: number | null; zoneName?: string;
}): { ok: true; value: DeliveryAreaInput } | { ok: false; error: string } {
  const district = canonicalDistrict(input.district);
  if (!district)
    return { ok: false, error: `Unknown district: ${input.district}. Pick from the district list.` };
  const areaName = input.areaName.trim().replace(/\s+/g, " ");
  if (areaName.length < 1 || areaName.length > 120)
    return { ok: false, error: "Area name must be 1–120 characters." };
  for (const [label, v] of [
    ["Delivery fee", input.feePaisa],
    ["Free-delivery threshold", input.freeAbovePaisa],
    ["Minimum order", input.minOrderPaisa],
  ] as const) {
    if (v !== null && (!Number.isInteger(v) || v < 0))
      return { ok: false, error: `${label} must be a whole number of paisa (0 or more), or blank.` };
  }
  if (input.etaDays !== null &&
      (!Number.isInteger(input.etaDays) || input.etaDays < 0 || input.etaDays > 60))
    return { ok: false, error: "ETA must be a whole number of days (0–60), or blank." };
  const zoneId = input.zoneId ?? null;
  if (zoneId !== null && (!Number.isInteger(zoneId) || zoneId <= 0))
    return { ok: false, error: "Zone grouping id is invalid." };
  return {
    ok: true,
    value: {
      district, areaName, feePaisa: input.feePaisa,
      freeAbovePaisa: input.freeAbovePaisa,
      minOrderPaisa: input.minOrderPaisa, etaDays: input.etaDays,
      codAllowed: Boolean(input.codAllowed), active: Boolean(input.active),
      sortOrder: Number.isInteger(input.sortOrder) ? Number(input.sortOrder) : 0,
      zoneId, zoneName: (input.zoneName ?? "").trim().slice(0, 120),
    },
  };
}

/**
 * One-time backfill plan: zones -> areas, ONLY where a zone fee exists
 * (a null fee means "by phone" — no area, no invented value). One area
 * per (zone district), named after the zone (the existing row's label),
 * fee/free-above/active/sort copied from the zone. Mirrors the SQL in
 * db.ts; kept pure so idempotency/skipping are unit-tested.
 */
export function backfillAreasFromZones(
  zones: DbDeliveryZone[],
): DeliveryAreaInput[] {
  const seen = new Set<string>();
  const out: DeliveryAreaInput[] = [];
  for (const zone of zones) {
    if (zone.feePaisa === null) continue; // no fee = phone-confirmed, skip
    for (const rawDistrict of zone.districts) {
      const district = canonicalDistrict(rawDistrict);
      if (!district) continue;
      const areaName = zone.name.trim().replace(/\s+/g, " ");
      if (!areaName) continue;
      const key = `${district}\n${areaName.toLowerCase()}`;
      if (seen.has(key)) continue; // ON CONFLICT DO NOTHING equivalent
      seen.add(key);
      out.push({
        district, areaName, feePaisa: zone.feePaisa,
        freeAbovePaisa: zone.freeAbovePaisa, minOrderPaisa: null,
        etaDays: null, codAllowed: true, active: zone.isActive,
        sortOrder: zone.sortOrder, zoneId: zone.id, zoneName: zone.name,
      });
    }
  }
  return out;
}

/* ---------------- CSV / bulk-paste import ---------------- */

export interface AreaCsvError { line: number; message: string }
export interface AreaCsvResult {
  rows: DeliveryAreaInput[];
  errors: AreaCsvError[];
}

/** Split one CSV line, honouring double-quoted fields. */
function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { cells.push(cell); cell = ""; }
    else cell += ch;
  }
  cells.push(cell);
  return cells.map((c) => c.trim());
}

/** "Rs. 1,500" / "1500" / "1500.50" (NPR) -> paisa, or null if invalid. */
function parseNprCell(raw: string): number | null {
  const cleaned = raw.replace(/^(rs\.?|npr)\s*/i, "").replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/**
 * Parse bulk delivery areas, one per line:
 *   district,area,fee[,free_above,min_order,eta_days,cod]
 * Money columns are NPR (rupees). Blank optional = none; cod blank =
 * yes (yes/no/true/false/1/0). An optional header row starting with
 * "district" is skipped. Every bad line is reported with its line
 * number; callers import NOTHING when errors exist (no partial silent
 * import). Imported areas are active, sort_order = line order.
 */
export function parseDeliveryAreaCsv(text: string): AreaCsvResult {
  const rows: DeliveryAreaInput[] = [];
  const errors: AreaCsvError[] = [];
  const seen = new Set<string>();
  const lines = text.split(/\r?\n/);
  let firstContent = true;
  lines.forEach((rawLine, idx) => {
    const line = idx + 1;
    if (!rawLine.trim()) return;
    const cells = splitCsvLine(rawLine);
    if (firstContent && /^district$/i.test(cells[0] ?? "")) {
      firstContent = false;
      return; // header row
    }
    firstContent = false;
    if (cells.length < 3 || cells.length > 7) {
      errors.push({ line, message: `Expected district,area,fee[,free_above,min_order,eta_days,cod] — got ${cells.length} column(s).` });
      return;
    }
    const [districtRaw, areaName, feeRaw, freeRaw = "", minRaw = "",
      etaRaw = "", codRaw = ""] = cells;
    const district = canonicalDistrict(districtRaw);
    if (!district) {
      errors.push({ line, message: `Unknown district: ${districtRaw}.` });
      return;
    }
    if (!areaName) {
      errors.push({ line, message: "Area name is blank." });
      return;
    }
    const feePaisa = parseNprCell(feeRaw);
    if (feePaisa === null) {
      errors.push({ line, message: `Fee "${feeRaw}" is not a valid NPR amount.` });
      return;
    }
    const optionalMoney = (label: string, raw: string): number | null | undefined => {
      if (!raw) return null;
      const v = parseNprCell(raw);
      if (v === null) errors.push({ line, message: `${label} "${raw}" is not a valid NPR amount.` });
      return v ?? undefined;
    };
    const freeAbovePaisa = optionalMoney("Free-above", freeRaw);
    const minOrderPaisa = optionalMoney("Minimum order", minRaw);
    if (freeAbovePaisa === undefined || minOrderPaisa === undefined) return;
    let etaDays: number | null = null;
    if (etaRaw) {
      if (!/^\d+$/.test(etaRaw) || Number(etaRaw) > 60) {
        errors.push({ line, message: `ETA "${etaRaw}" must be whole days (0–60).` });
        return;
      }
      etaDays = Number(etaRaw);
    }
    let codAllowed = true;
    if (codRaw) {
      if (/^(yes|true|1|y)$/i.test(codRaw)) codAllowed = true;
      else if (/^(no|false|0|n)$/i.test(codRaw)) codAllowed = false;
      else {
        errors.push({ line, message: `COD "${codRaw}" must be yes or no.` });
        return;
      }
    }
    const key = `${district}\n${areaName.toLowerCase()}`;
    if (seen.has(key)) {
      errors.push({ line, message: `Duplicate area "${areaName}" in ${district} in this import.` });
      return;
    }
    seen.add(key);
    rows.push({
      district, areaName, feePaisa, freeAbovePaisa, minOrderPaisa,
      etaDays, codAllowed, active: true, sortOrder: rows.length,
      zoneId: null, zoneName: "",
    });
  });
  return { rows, errors };
}
