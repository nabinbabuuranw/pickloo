/** Product image upload rules (pure, unit-tested). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Decompression-bomb guard, checked against decoded dimensions. */
export const MAX_IMAGE_PIXELS = 40_000_000;
export const MAX_IMAGE_SIDE = 12_000;
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg", "image/png", "image/webp", "image/avif",
  // HEIC/HEIF (iPhone photos): accepted at this gate so the server can
  // try a real decode and convert; when the server image library has
  // no HEVC decoder it rejects honestly with a convert-to-JPEG hint
  // (see server/image-processing). Never silently stored as-is.
  "image/heic", "image/heif",
] as const;

export function validateImageUpload(
  type: string, size: number,
): { ok: true } | { ok: false; error: string } {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(type))
    return { ok: false, error: "Only JPEG, PNG, WebP, AVIF or HEIC images are allowed." };
  if (!Number.isFinite(size) || size <= 0)
    return { ok: false, error: "Image file is empty." };
  if (size > MAX_IMAGE_BYTES)
    return { ok: false, error: "Image must be 5MB or smaller." };
  return { ok: true };
}

export type SniffedImageFormat =
  | "jpeg" | "png" | "webp" | "avif" | "heic" | "gif" | "svg" | "unknown";

/**
 * Magic-byte sniffing: the declared Content-Type is client-controlled,
 * so the server trusts only the bytes. HEIC vs AVIF is decided by the
 * ISO-BMFF ftyp brand (both are HEIF containers; sharp reports both
 * as format "heif", so brand is the only honest discriminator).
 */
export function sniffImageFormat(bytes: Uint8Array): SniffedImageFormat {
  const b = bytes;
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...b.slice(from, to));
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return "jpeg";
  if (b.length >= 8 && b[0] === 0x89 && ascii(1, 4) === "PNG")
    return "png";
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP")
    return "webp";
  if (b.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a"))
    return "gif";
  if (b.length >= 12 && ascii(4, 8) === "ftyp") {
    const brands = ascii(8, Math.min(b.length, 32));
    if (/^(avif|avis)/.test(brands)) return "avif";
    if (/^(heic|heix|hevc|hevx|heim|heis|hevm|hevs|mif1|mif2|msf1|miaf)/.test(brands))
      return "heic";
    return "unknown";
  }
  const head = ascii(0, Math.min(b.length, 256)).trimStart().toLowerCase();
  if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg")))
    return "svg";
  return "unknown";
}

/** Declared MIME type -> the sniffed format it must match. */
export const MIME_TO_FORMAT: Record<string, SniffedImageFormat> = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/heic": "heic",
  "image/heif": "heic",
};

export interface ProductImage {
  url: string;
  alt: string;
  /** 800px card variant from the upload route, when known. */
  cardUrl?: string;
  /** Tiny inline blur placeholder (data:image/webp;base64,...). */
  blurDataUrl?: string;
}

export const MAX_ALT_LENGTH = 300;
/** Blur placeholders are ~20px WebP; anything bigger is not a blur. */
export const MAX_BLUR_DATA_URL_LENGTH = 20_000;
export const BLUR_DATA_URL_PATTERN =
  /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

export function isValidBlurDataUrl(value: unknown): boolean {
  return typeof value === "string" && value.length > 0 &&
    value.length <= MAX_BLUR_DATA_URL_LENGTH &&
    BLUR_DATA_URL_PATTERN.test(value);
}

/**
 * Alt text is required in storage but never blocks an upload: an
 * explicit alt wins, else a humanised file/product name, else a
 * plain Pickloo default. The admin can edit it before saving.
 */
export function defaultAltText(input: {
  alt?: string | null;
  productName?: string | null;
  fileName?: string | null;
}): string {
  const explicit = input.alt?.trim();
  if (explicit) return explicit.slice(0, MAX_ALT_LENGTH);
  const product = input.productName?.trim();
  if (product) return `${product} — Pickloo product photo`.slice(0, MAX_ALT_LENGTH);
  const fromFile = (input.fileName ?? "")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Camera names like IMG 2041 / DSC 0012 describe nothing; skip them.
  if (fromFile && !/^(img|dsc|pxl|photo|image|whatsapp image)[\s\d]*$/i.test(fromFile))
    return `${fromFile} — Pickloo product photo`.slice(0, MAX_ALT_LENGTH);
  return "Pickloo product photo";
}

/**
 * Guarantee every stored image has non-empty alt (server-side fill on
 * product save, so an older admin UI that posts alt:"" cannot persist
 * inaccessible images) and drop invalid blur placeholders.
 */
export function normalizeProductImages(
  images: ProductImage[],
  productName?: string | null,
  weightGrams?: number | null,
): ProductImage[] {
  const fallback = productName?.trim()
    ? `${productName.trim()}${weightGrams ? ` ${weightGrams} gm` : ""} chicken pickle jar`
    : undefined;
  return images.map((img) => ({
    url: img.url,
    alt: img.alt?.trim()
      ? img.alt.trim().slice(0, MAX_ALT_LENGTH)
      : (fallback ?? defaultAltText({})).slice(0, MAX_ALT_LENGTH),
    ...(img.cardUrl ? { cardUrl: img.cardUrl } : {}),
    ...(isValidBlurDataUrl(img.blurDataUrl)
      ? { blurDataUrl: img.blurDataUrl }
      : {}),
  }));
}

/**
 * Upload naming is `<base>-1600.webp` + `<base>-800.webp`; given either
 * variant, return the sibling so delete/replace cleans up BOTH files
 * even for images saved before cardUrl was recorded.
 */
export function siblingVariantUrl(url: string): string | null {
  if (/-1600\.webp($|\?)/.test(url)) return url.replace(/-1600\.webp/, "-800.webp");
  if (/-800\.webp($|\?)/.test(url)) return url.replace(/-800\.webp/, "-1600.webp");
  return null;
}

/**
 * Stored-file URLs orphaned by an image-list change: every url/cardUrl
 * (plus derived siblings) present before and absent after. Site-path
 * defaults (/images/...) are never deletable and are excluded.
 */
export function orphanedImageUrls(
  before: readonly Partial<ProductImage>[],
  after: readonly Partial<ProductImage>[],
): string[] {
  const kept = new Set<string>();
  for (const img of after) {
    if (img.url) kept.add(img.url);
    if (img.cardUrl) kept.add(img.cardUrl);
  }
  const orphans = new Set<string>();
  for (const img of before) {
    for (const candidate of [img.url, img.cardUrl]) {
      if (!candidate || kept.has(candidate) || candidate.startsWith("/"))
        continue;
      orphans.add(candidate);
      const sibling = siblingVariantUrl(candidate);
      if (sibling && !kept.has(sibling)) orphans.add(sibling);
    }
  }
  return [...orphans];
}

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
