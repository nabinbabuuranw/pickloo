/**
 * Static dial codes for the admin recipients panel. Committed on purpose:
 * no runtime fetch, works offline, and no phone-number library in the
 * client bundle. `popular` entries are pinned to the top of the picker;
 * array order also breaks ties when two countries share a dial code
 * (+1 US/CA, +7 RU/KZ). `len` is the accepted national-number length
 * band; it is a guard against obvious typos, not an authority. Meta is.
 */
export type Country = {
  iso2: string;
  name: string;
  dial: string;
  popular?: boolean;
  len?: [number, number];
};

export const COUNTRIES: Country[] = [
  { iso2: "NP", name: "Nepal", dial: "977", popular: true, len: [10, 10] },
  { iso2: "IN", name: "India", dial: "91", popular: true, len: [10, 10] },
  { iso2: "AE", name: "United Arab Emirates", dial: "971", popular: true, len: [9, 9] },
  { iso2: "QA", name: "Qatar", dial: "974", popular: true, len: [8, 8] },
  { iso2: "SA", name: "Saudi Arabia", dial: "966", popular: true, len: [9, 9] },
  { iso2: "KW", name: "Kuwait", dial: "965", popular: true, len: [8, 8] },
  { iso2: "MY", name: "Malaysia", dial: "60", popular: true, len: [9, 10] },
  { iso2: "AU", name: "Australia", dial: "61", popular: true, len: [9, 9] },
  { iso2: "GB", name: "United Kingdom", dial: "44", popular: true, len: [10, 10] },
  { iso2: "US", name: "United States", dial: "1", popular: true, len: [10, 10] },
  { iso2: "CA", name: "Canada", dial: "1", popular: true, len: [10, 10] },
  { iso2: "JP", name: "Japan", dial: "81", popular: true, len: [10, 10] },
  { iso2: "KR", name: "South Korea", dial: "82", popular: true, len: [9, 10] },
  { iso2: "OM", name: "Oman", dial: "968", len: [8, 8] },
  { iso2: "BH", name: "Bahrain", dial: "973", len: [8, 8] },
  { iso2: "SG", name: "Singapore", dial: "65", len: [8, 8] },
  { iso2: "HK", name: "Hong Kong", dial: "852", len: [8, 8] },
  { iso2: "NZ", name: "New Zealand", dial: "64", len: [8, 10] },
  { iso2: "DE", name: "Germany", dial: "49", len: [10, 11] },
  { iso2: "FR", name: "France", dial: "33", len: [9, 9] },
  { iso2: "IT", name: "Italy", dial: "39", len: [9, 10] },
  { iso2: "ES", name: "Spain", dial: "34", len: [9, 9] },
  { iso2: "NL", name: "Netherlands", dial: "31", len: [9, 9] },
  { iso2: "PT", name: "Portugal", dial: "351", len: [9, 9] },
  { iso2: "IE", name: "Ireland", dial: "353", len: [9, 9] },
  { iso2: "SE", name: "Sweden", dial: "46", len: [9, 9] },
  { iso2: "NO", name: "Norway", dial: "47", len: [8, 8] },
  { iso2: "DK", name: "Denmark", dial: "45", len: [8, 8] },
  { iso2: "CH", name: "Switzerland", dial: "41", len: [9, 9] },
  { iso2: "PL", name: "Poland", dial: "48", len: [9, 9] },
  { iso2: "CZ", name: "Czechia", dial: "420", len: [9, 9] },
  { iso2: "RO", name: "Romania", dial: "40", len: [9, 9] },
  { iso2: "UA", name: "Ukraine", dial: "380", len: [9, 9] },
  { iso2: "RU", name: "Russia", dial: "7", len: [10, 10] },
  { iso2: "KZ", name: "Kazakhstan", dial: "7", len: [10, 10] },
  { iso2: "TR", name: "Turkey", dial: "90", len: [10, 10] },
  { iso2: "IL", name: "Israel", dial: "972", len: [9, 9] },
  { iso2: "CN", name: "China", dial: "86", len: [11, 11] },
  { iso2: "TH", name: "Thailand", dial: "66", len: [9, 9] },
  { iso2: "VN", name: "Vietnam", dial: "84", len: [9, 9] },
  { iso2: "PH", name: "Philippines", dial: "63", len: [10, 10] },
  { iso2: "ID", name: "Indonesia", dial: "62", len: [9, 12] },
  { iso2: "BD", name: "Bangladesh", dial: "880", len: [10, 10] },
  { iso2: "PK", name: "Pakistan", dial: "92", len: [10, 10] },
  { iso2: "LK", name: "Sri Lanka", dial: "94", len: [9, 9] },
  { iso2: "BT", name: "Bhutan", dial: "975", len: [8, 8] },
  { iso2: "MV", name: "Maldives", dial: "960", len: [7, 7] },
  { iso2: "MM", name: "Myanmar", dial: "95", len: [8, 10] },
  { iso2: "AF", name: "Afghanistan", dial: "93", len: [9, 9] },
  { iso2: "ZA", name: "South Africa", dial: "27", len: [9, 9] },
  { iso2: "NG", name: "Nigeria", dial: "234", len: [10, 10] },
  { iso2: "KE", name: "Kenya", dial: "254", len: [9, 9] },
  { iso2: "EG", name: "Egypt", dial: "20", len: [10, 10] },
  { iso2: "BR", name: "Brazil", dial: "55", len: [10, 11] },
  { iso2: "MX", name: "Mexico", dial: "52", len: [10, 10] },
  { iso2: "AR", name: "Argentina", dial: "54", len: [10, 10] },
];

const DEFAULT_BAND: [number, number] = [6, 12];
const band = (c: Country): [number, number] => c.len ?? DEFAULT_BAND;

export function byIso2(iso2: string): Country | undefined {
  return COUNTRIES.find((c) => c.iso2 === iso2);
}

/** Flag emoji from the ISO code. No image assets, works offline. */
export function flagOf(iso2: string): string {
  return iso2
    .toUpperCase()
    .replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));
}

/**
 * Country + national number -> E.164 digits (no "+"). Returns null when
 * the national part is the wrong shape for that country.
 * Strips a trunk zero ("0981..." -> "981...") and, when the pasted value
 * still carries the dial code and is longer than the country's band,
 * strips the dial code once ("9779779812345" -> "9779812345").
 */
export function toE164(iso2: string, rawNational: string): string | null {
  const c = byIso2(iso2);
  if (!c) return null;
  let n = rawNational.replace(/\D/g, "");
  n = n.replace(/^0+/, "");
  const [lo, hi] = band(c);
  if (n.length > hi && n.startsWith(c.dial)) n = n.slice(c.dial.length);
  if (n.length < lo || n.length > hi) return null;
  const e164 = `${c.dial}${n}`;
  if (e164.length < 8 || e164.length > 15) return null;
  // Nepal mobiles only: 9[78] + 8 digits (98… and 97…, e.g. the shop number).
  if (c.iso2 === "NP" && !/^9[78]\d{8}$/.test(n)) return null;
  return e164;
}

/** Stored E.164 digits -> country, for display and for editing. */
export function countryOf(digits: string): Country | null {
  const d = digits.replace(/\D/g, "");
  for (const size of [3, 2, 1]) {
    const dial = d.slice(0, size);
    const rest = d.slice(size);
    for (const c of COUNTRIES) {
      if (c.dial !== dial) continue;
      const [lo, hi] = band(c);
      if (rest.length >= lo && rest.length <= hi) return c;
    }
  }
  return null;
}

/**
 * A pasted or autofilled full international number -> country + national.
 * Longest dial code wins (3, then 2, then 1). Plain local digits return
 * null, so typing "9812345678" is never hijacked into another country.
 */
export function parseE164(raw: string): { iso2: string; national: string } | null {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  const body = trimmed.startsWith("00") ? digits.slice(2) : digits;
  for (const size of [3, 2, 1]) {
    const dial = body.slice(0, size);
    const national = body.slice(size);
    for (const c of COUNTRIES) {
      if (c.dial !== dial) continue;
      const [lo, hi] = band(c);
      if (national.length >= lo && national.length <= hi) {
        return { iso2: c.iso2, national };
      }
    }
  }
  return null;
}

/** Display only: "+977 9812345678". */
export function formatE164(digits: string): string {
  const c = countryOf(digits);
  if (!c) return `+${digits}`;
  return `+${c.dial} ${digits.slice(c.dial.length)}`;
}
