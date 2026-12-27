/** Product image upload rules (pure, unit-tested). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg", "image/png", "image/webp", "image/avif",
] as const;

export function validateImageUpload(
  type: string, size: number,
): { ok: true } | { ok: false; error: string } {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(type))
    return { ok: false, error: "Only JPEG, PNG, WebP or AVIF images are allowed." };
  if (!Number.isFinite(size) || size <= 0)
    return { ok: false, error: "Image file is empty." };
  if (size > MAX_IMAGE_BYTES)
    return { ok: false, error: "Image must be 5MB or smaller." };
  return { ok: true };
}

export interface ProductImage { url: string; alt: string }

/** Move an image to primary (first) position; first = cards/gallery/OG. */
export function makePrimary(images: ProductImage[], index: number): ProductImage[] {
  if (index <= 0 || index >= images.length) return [...images];
  const next = [...images];
  const [picked] = next.splice(index, 1);
  next.unshift(picked);
  return next;
}

export function moveImage(
  images: ProductImage[], from: number, to: number,
): ProductImage[] {
  if (from === to || from < 0 || to < 0 ||
      from >= images.length || to >= images.length) return [...images];
  const next = [...images];
  const [picked] = next.splice(from, 1);
  next.splice(to, 0, picked);
  return next;
}

/** Placeholder shown when a product has no image at all. */
export const NO_IMAGE_PLACEHOLDER = "/images/pickloo/crown.jpg";
export function primaryImage(images: ProductImage[] | undefined, fallback: string): string {
  return images?.[0]?.url || fallback || NO_IMAGE_PLACEHOLDER;
}
