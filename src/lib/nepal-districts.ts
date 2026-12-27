/**
 * Nepal provinces + all 77 districts (pure data, client-safe).
 * Used by the admin delivery-zone editor (district picker) and by
 * server-side zone validation. This is geography only — it does NOT
 * say Pickloo delivers anywhere; served areas are owner-set DB zones.
 */
export const NEPAL_PROVINCE_DISTRICTS = {
  Koshi: ["Bhojpur", "Dhankuta", "Ilam", "Jhapa", "Khotang", "Morang",
    "Okhaldhunga", "Panchthar", "Sankhuwasabha", "Solukhumbu", "Sunsari",
    "Taplejung", "Terhathum", "Udayapur"],
  Madhesh: ["Bara", "Dhanusha", "Mahottari", "Parsa", "Rautahat",
    "Saptari", "Sarlahi", "Siraha"],
  Bagmati: ["Bhaktapur", "Chitwan", "Dhading", "Dolakha", "Kathmandu",
    "Kavrepalanchok", "Lalitpur", "Makwanpur", "Nuwakot", "Ramechhap",
    "Rasuwa", "Sindhuli", "Sindhupalchok"],
  Gandaki: ["Baglung", "Gorkha", "Kaski", "Lamjung", "Manang", "Mustang",
    "Myagdi", "Nawalpur", "Parbat", "Syangja", "Tanahun"],
  Lumbini: ["Arghakhanchi", "Banke", "Bardiya", "Dang", "Gulmi",
    "Kapilvastu", "Palpa", "Parasi", "Pyuthan", "Rolpa", "Rukum East",
    "Rupandehi"],
  Karnali: ["Dailekh", "Dolpa", "Humla", "Jajarkot", "Jumla", "Kalikot",
    "Mugu", "Rukum West", "Salyan", "Surkhet"],
  Sudurpashchim: ["Achham", "Baitadi", "Bajhang", "Bajura", "Dadeldhura",
    "Darchula", "Doti", "Kailali", "Kanchanpur"],
} as const;

export type NepalProvince = keyof typeof NEPAL_PROVINCE_DISTRICTS;
export const NEPAL_PROVINCES_LIST = Object.keys(
  NEPAL_PROVINCE_DISTRICTS,
) as NepalProvince[];
export const ALL_NEPAL_DISTRICTS: string[] = NEPAL_PROVINCES_LIST.flatMap(
  (p) => [...NEPAL_PROVINCE_DISTRICTS[p]],
);

/** " sunsari District " -> "sunsari" (comparison form). */
export function normaliseDistrict(value: string): string {
  return value.trim().toLowerCase().replace(/\s+district$/, "")
    .replace(/\s+/g, " ");
}

/** Canonical district spelling, or null when not a known district. */
export function canonicalDistrict(value: string): string | null {
  const wanted = normaliseDistrict(value);
  return ALL_NEPAL_DISTRICTS.find((d) => normaliseDistrict(d) === wanted) ?? null;
}

export function provinceForDistrict(value: string): NepalProvince | null {
  const canonical = canonicalDistrict(value);
  if (!canonical) return null;
  return NEPAL_PROVINCES_LIST.find((p) =>
    (NEPAL_PROVINCE_DISTRICTS[p] as readonly string[]).includes(canonical),
  ) ?? null;
}

export function districtsOfProvince(province: string): string[] {
  const list = (NEPAL_PROVINCE_DISTRICTS as Record<string, readonly string[]>)[province];
  return list ? [...list] : [];
}
