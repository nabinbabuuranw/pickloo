/**
 * OWNER SWITCH — the delivery promise, in one place.
 *
 * The owner has not yet confirmed that a 7-day promise holds in every
 * district (Karnali and Sudurpashchim can take longer than a week from
 * Sunsari), so the honest version ships by default:
 * 7 days in Koshi and the major cities, confirmed by phone everywhere else.
 *
 * If the owner later confirms 7 days everywhere, the flip is one line:
 *
 *   export const PROMISE_EVERYWHERE = false;   // ← change to true, nothing else
 *
 * That single edit changes the badge, the /delivery table, the /shipping
 * page and the /returns page together. Everything reads from here; do not
 * retype the promise in a component.
 */
import {
  ALL_NEPAL_DISTRICTS,
  NEPAL_PROVINCE_DISTRICTS,
  canonicalDistrict,
} from "./nepal-districts";

export const PROMISE_EVERYWHERE = false;

/** The promise, in days, for districts we can promise. ONE place this number lives. */
export const PROMISE_DAYS = 7;

/** Districts whose main city customers ask for by name. Edit this list to change zone 2. */
export const MAJOR_CITY_DISTRICTS = [
  "Kathmandu", "Lalitpur", "Bhaktapur",   // Kathmandu Valley
  "Kaski",                                // Pokhara
  "Chitwan",                              // Bharatpur
  "Rupandehi",                            // Butwal / Bhairahawa
  "Banke",                                // Nepalgunj
] as const;

export type DeliveryZoneId = "koshi" | "major-city" | "rest";

export interface DeliveryPromiseZone {
  id: DeliveryZoneId;
  /** Short name shown to customers, e.g. "Koshi". */
  name: string;
  districts: string[];
  /** null = no fixed number, confirmed by phone. */
  days: number | null;
  /** What the /delivery "Delivery time" cell prints for a district in this zone. */
  cell: string;
}

/**
 * Zone rule:
 * 1. "Koshi": every district in NEPAL_PROVINCE_DISTRICTS.Koshi (derived,
 *    not typed) — the kitchen is in Inaruwa, Sunsari.
 * 2. "Major cities": MAJOR_CITY_DISTRICTS minus any already in zone 1.
 * 3. "Rest of Nepal": every other district (all of Karnali and
 *    Sudurpashchim live here), no fixed number unless PROMISE_EVERYWHERE.
 * `cell` is derived from `days` so the two can never disagree.
 */
function cellFor(days: number | null): string {
  return days === null
    ? "Confirmed by phone — usually longer in Karnali and Sudurpashchim"
    : `${days} day${days === 1 ? "" : "s"}`;
}

const koshiDistricts = [...NEPAL_PROVINCE_DISTRICTS.Koshi];
const majorCityDistricts = MAJOR_CITY_DISTRICTS.filter(
  (d) => !koshiDistricts.includes(d as (typeof koshiDistricts)[number]),
);
const promised = new Set<string>([...koshiDistricts, ...majorCityDistricts]);
const restDistricts = ALL_NEPAL_DISTRICTS.filter((d) => !promised.has(d));
const restDays = PROMISE_EVERYWHERE ? PROMISE_DAYS : null;

export const DELIVERY_PROMISE_ZONES: readonly DeliveryPromiseZone[] = [
  { id: "koshi", name: "Koshi", districts: koshiDistricts, days: PROMISE_DAYS, cell: cellFor(PROMISE_DAYS) },
  { id: "major-city", name: "Major cities", districts: [...majorCityDistricts], days: PROMISE_DAYS, cell: cellFor(PROMISE_DAYS) },
  { id: "rest", name: "Rest of Nepal", districts: restDistricts, days: restDays, cell: cellFor(restDays) },
];

/** District -> zone. Unknown or blank district falls through to "rest". */
export function zoneForDistrict(district: string): DeliveryPromiseZone {
  const canonical = canonicalDistrict(district);
  if (canonical) {
    const zone = DELIVERY_PROMISE_ZONES.find((z) => z.districts.includes(canonical));
    if (zone) return zone;
  }
  return DELIVERY_PROMISE_ZONES[2];
}

/** Pill text, e.g. "Delivery within 7 days in Koshi & major cities". */
export const PROMISE_BADGE = PROMISE_EVERYWHERE
  ? `Delivery within ${PROMISE_DAYS} days across Nepal`
  : `Delivery within ${PROMISE_DAYS} days in Koshi & major cities`;
/** One-line qualifier under the pill. */
export const PROMISE_NOTE = PROMISE_EVERYWHERE
  ? "Every order, every district."
  : "Elsewhere in Nepal the delivery time is confirmed by phone before dispatch.";
/** Full sentence for the policy pages and /delivery intro. */
export const PROMISE_SENTENCE = PROMISE_EVERYWHERE
  ? `Jars reach every district in Nepal within ${PROMISE_DAYS} days of your order.`
  : `Jars reach Koshi and the major cities within ${PROMISE_DAYS} days of your order. Everywhere else in Nepal, the delivery time is confirmed by phone before dispatch.`;
