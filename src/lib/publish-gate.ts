/** Product publish gate: a product may only become active/published
 *  when every food-safety fact is owner-provided. Existing already-
 *  active products are NOT unpublished by this gate — it applies to
 *  creating an active product or switching inactive -> active. */
export interface PublishFacts {
  stock?: number | null;
  ingredients?: string | null;
  allergens?: string | null;
  netWeight?: string | null;
  shelfLife?: string | null;
  storage?: string | null;
  foodLicence?: string | null;
}

export function missingPublishFacts(f: PublishFacts): string[] {
  const missing: string[] = [];
  if (f.stock === undefined || f.stock === null) missing.push("stock count");
  if (!f.ingredients?.trim()) missing.push("ingredients");
  if (!f.allergens?.trim()) missing.push("allergens");
  if (!f.netWeight?.trim()) missing.push("net weight");
  if (!f.shelfLife?.trim()) missing.push("shelf life");
  if (!f.storage?.trim()) missing.push("storage instructions");
  if (!f.foodLicence?.trim()) missing.push("food licence number");
  return missing;
}

export function publishGateError(f: PublishFacts): string {
  const missing = missingPublishFacts(f);
  return missing.length
    ? `Cannot publish yet — missing: ${missing.join(", ")}. Save it as inactive, fill these in, then publish.`
    : "";
}
