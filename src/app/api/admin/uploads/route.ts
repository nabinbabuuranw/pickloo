import { requireAdmin } from "@/lib/server/auth";
import { auditLog } from "@/lib/server/audit";
import {
  clientErrorResponse, json, readJson, serverError,
} from "@/lib/server/http";
import {
  defaultAltText, orphanedImageUrls, validateImageUpload,
} from "@/lib/image-upload";
import { processProductImage } from "@/lib/server/image-processing";
import {
  deleteStoredImages, imageStorageConfigured, imageStorageKind,
  STORAGE_SETUP_HINT, uploadProductImage,
} from "@/lib/server/image-storage";

export const dynamic = "force-dynamic";

/** Storage status for the admin editor (honest not-configured state). */
export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  return json({
    configured: imageStorageConfigured(),
    kind: imageStorageKind(),
    hint: imageStorageConfigured() ? "" : STORAGE_SETUP_HINT,
  });
}

/**
 * Product image upload: admin only, max 5MB jpeg/png/webp/avif/heic.
 * Bytes are sniffed and fully decoded (declared type is not trusted;
 * HEIC converts only if the server library can decode HEVC, else an
 * honest 415). Stored as WebP 1600px + 800px card + inline blur
 * placeholder; EXIF/metadata stripped by re-encode, orientation
 * applied. Alt text: explicit `alt` form field wins, else a default
 * from `productName`/file name — the response alt is never empty.
 */
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  if (!imageStorageConfigured())
    return json({ error: STORAGE_SETUP_HINT, code: "STORAGE_NOT_CONFIGURED" }, 503);
  const uploaded: string[] = [];
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File))
      return json({ error: "Attach an image file." }, 400);
    const check = validateImageUpload(file.type, file.size);
    if (!check.ok) return json({ error: check.error }, 400);
    const input = Buffer.from(await file.arrayBuffer());
    const processed = await processProductImage(input, file.type);
    const alt = defaultAltText({
      alt: typeof form.get("alt") === "string" ? form.get("alt") as string : null,
      productName: typeof form.get("productName") === "string"
        ? form.get("productName") as string : null,
      fileName: file.name,
    });
    const base = `products/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    // Sequential so a card failure can clean up the large variant
    // instead of orphaning it in storage.
    const url = await uploadProductImage(`${base}-1600.webp`, processed.large);
    uploaded.push(url);
    const cardUrl = await uploadProductImage(`${base}-800.webp`, processed.card);
    uploaded.push(cardUrl);
    await auditLog(gate.user.email, "upload.create", url,
      { entity: "upload", actorRole: gate.role });
    return json({
      url, cardUrl, alt,
      blurDataUrl: processed.blurDataUrl,
      width: processed.width, height: processed.height,
      format: processed.format,
    }, 201);
  } catch (err) {
    if (uploaded.length) void deleteStoredImages(uploaded);
    return clientErrorResponse(err) ?? serverError(err);
  }
}

/**
 * Remove an uploaded image from storage (cleanup, logged). Deletes
 * the 1600px file AND its 800px card sibling; site defaults and
 * foreign URLs are refused by the storage guard.
 */
export async function DELETE(req: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const body = await readJson(req);
  const url = typeof body.url === "string" ? body.url : "";
  const cardUrl = typeof body.cardUrl === "string" ? body.cardUrl : "";
  if (!url) return json({ error: "url is required" }, 400);
  const targets = orphanedImageUrls([{ url, cardUrl }], []);
  const deleted = await deleteStoredImages(targets);
  await auditLog(gate.user.email, "upload.delete", url,
    { entity: "upload", actorRole: gate.role });
  return json({ deleted: deleted > 0, deletedCount: deleted });
}
