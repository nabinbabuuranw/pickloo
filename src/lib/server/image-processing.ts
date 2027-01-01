import sharp, { type Metadata } from "sharp";
import {
  MAX_IMAGE_PIXELS, MAX_IMAGE_SIDE, MIME_TO_FORMAT, sniffImageFormat,
  type SniffedImageFormat,
} from "@/lib/image-upload";

/**
 * Server-side image decode + variant generation. The declared
 * Content-Type is never trusted: bytes are sniffed, the sniffed
 * format must match the declaration, sharp must fully decode the
 * image (metadata alone accepts truncated files), and dimensions
 * are capped before any variant is rendered.
 *
 * HEIC: attempted for real. This sharp/libvips build ships libheif
 * with AV1 only (heif input suffix is .avif; HEVC encode/decode is
 * unsupported), so iPhone HEIC photos fail decode and are rejected
 * with an honest convert hint instead of being stored broken. If a
 * future build gains HEVC, the same path converts them to WebP.
 */
export class ImageProcessingError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 400, code = "INVALID_IMAGE") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ProcessedImage {
  /** 1600px WebP (product page / gallery). */
  large: Buffer;
  /** 800px WebP (cards). */
  card: Buffer;
  /** ~20px inline blur placeholder, same recipe as scripts/build-blur. */
  blurDataUrl: string;
  width: number;
  height: number;
  format: SniffedImageFormat;
}

const HEIC_HINT =
  "HEIC photos cannot be converted on this server yet (no HEVC decoder). " +
  "On the iPhone, open the photo, Share → Save as JPEG (or set Camera → " +
  "Formats → Most Compatible), then upload the JPEG.";

export async function processProductImage(
  input: Buffer,
  declaredType: string,
): Promise<ProcessedImage> {
  const sniffed = sniffImageFormat(input);
  if (sniffed === "unknown" || sniffed === "gif" || sniffed === "svg")
    throw new ImageProcessingError(
      "That file is not a JPEG, PNG, WebP, AVIF or HEIC image.", 415,
      "UNSUPPORTED_IMAGE");
  const expected = MIME_TO_FORMAT[declaredType];
  if (expected && expected !== sniffed)
    throw new ImageProcessingError(
      `File contents (${sniffed}) do not match the declared type (${declaredType}). ` +
      "Re-export the photo and upload it again.", 415, "IMAGE_TYPE_MISMATCH");

  let meta: Metadata;
  try {
    meta = await sharp(input, { failOn: "error" }).metadata();
  } catch {
    throw new ImageProcessingError(
      sniffed === "heic" ? HEIC_HINT
        : "That image could not be decoded — it may be corrupt or truncated.",
      sniffed === "heic" ? 415 : 400,
      sniffed === "heic" ? "HEIC_UNSUPPORTED" : "IMAGE_DECODE_FAILED");
  }
  const width = meta.autoOrient?.width ?? meta.width ?? 0;
  const height = meta.autoOrient?.height ?? meta.height ?? 0;
  if (!width || !height)
    throw new ImageProcessingError(
      "That image has no readable dimensions.", 400, "IMAGE_DECODE_FAILED");
  if (width > MAX_IMAGE_SIDE || height > MAX_IMAGE_SIDE ||
      width * height > MAX_IMAGE_PIXELS)
    throw new ImageProcessingError(
      `Image is too large (${width}×${height}). Resize it to at most ` +
      `${MAX_IMAGE_SIDE}px per side and upload again.`, 413, "IMAGE_TOO_LARGE");
  if ((meta.pages ?? 1) > 1)
    throw new ImageProcessingError(
      "Animated/multi-page images are not supported — upload a single photo.",
      415, "IMAGE_ANIMATED");

  try {
    // Full decode happens here: toBuffer() on a truncated file throws
    // even when metadata() succeeded. rotate() applies EXIF
    // orientation; re-encode strips EXIF/GPS metadata.
    const [large, card, blur] = await Promise.all([
      sharp(input, { failOn: "error" }).rotate()
        .resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 82 }).toBuffer(),
      sharp(input, { failOn: "error" }).rotate()
        .resize({ width: 800, withoutEnlargement: true })
        .webp({ quality: 80 }).toBuffer(),
      sharp(input, { failOn: "error" }).rotate()
        .resize(20).webp({ quality: 40 }).toBuffer(),
    ]);
    return {
      large, card, width, height, format: sniffed,
      blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}`,
    };
  } catch {
    throw new ImageProcessingError(
      sniffed === "heic" ? HEIC_HINT
        : "That image could not be decoded — it may be corrupt or truncated.",
      sniffed === "heic" ? 415 : 400,
      sniffed === "heic" ? "HEIC_UNSUPPORTED" : "IMAGE_DECODE_FAILED");
  }
}
