/** Add-product form helpers (pure, unit-tested): slug derive/validate
 *  and the draft-vs-live success message. The server re-validates the
 *  slug (productSchema) and the publish gate; these only give the
 *  admin immediate, honest feedback before submitting. */

export const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_PRODUCT_SLUG_LENGTH = 100;

export function isValidProductSlug(slug: string): boolean {
  return slug.length >= 2
    && slug.length <= MAX_PRODUCT_SLUG_LENGTH
    && PRODUCT_SLUG_PATTERN.test(slug);
}

/** Error message for a slug, or "" when it is usable. */
export function productSlugError(
  slug: string, existingSlugs: readonly string[] = [],
): string {
  const value = slug.trim();
  if (!value) return "Slug is required — it becomes the product URL.";
  if (!isValidProductSlug(value))
    return "Slug must be 2–100 characters of lowercase letters, numbers "
      + "and single hyphens (e.g. chicken-pickle-250g).";
  if (existingSlugs.includes(value))
    return `Slug "${value}" is already used by another product — change it.`;
  return "";
}

/**
 * Derive a slug from the product name (+ weight, matching the existing
 * catalogue style: "Cute Little Pickloo" 250 -> cute-little-pickloo-250g).
 * A weight already written in the name ("Pickloo 250 gm") is normalised
 * to the -250g suffix instead of being duplicated.
 */
export function deriveProductSlug(
  name: string, weightGrams?: number | string | null,
): string {
  let slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const weight = Number(weightGrams);
  if (Number.isInteger(weight) && weight > 0) {
    const suffix = `-${weight}g`;
    slug = slug
      .replace(new RegExp(`-${weight}-?(?:gm|grams?|g)$`), "")
      .replace(/-+$/g, "");
    if (slug) slug = `${slug}${suffix}`;
  }
  if (slug.length > MAX_PRODUCT_SLUG_LENGTH) {
    slug = slug.slice(0, MAX_PRODUCT_SLUG_LENGTH).replace(/-+$/g, "");
  }
  return slug;
}

/** Success message that never claims a draft is live (or vice versa). */
export function newProductMessage(input: {
  name: string;
  weightGrams?: number | null;
  isActive: boolean;
}): string {
  const label = `${input.name}${input.weightGrams ? ` ${input.weightGrams} gm` : ""}`;
  return input.isActive
    ? `${label} added and published — it is live in the shop now.`
    : `${label} added as a draft — hidden from the shop until you `
      + "publish it below (food facts + stock count required).";
}
