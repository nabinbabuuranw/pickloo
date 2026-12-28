import sharp from "sharp";
import { requireAdmin } from "@/lib/server/auth";
import { auditLog } from "@/lib/server/audit";
import { json, readJson, serverError } from "@/lib/server/http";
import { validateImageUpload } from "@/lib/image-upload";
import {
  deleteStoredImage, imageStorageConfigured, imageStorageKind,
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
 * Product image upload: admin only, max 5MB jpeg/png/webp/avif.
 * Re-encoded with sharp to WebP at 1600px (primary) + 800px (card);
 * EXIF/metadata stripped by re-encode, orientation applied.
 */
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  if (!imageStorageConfigured())
    return json({ error: STORAGE_SETUP_HINT, code: "STORAGE_NOT_CONFIGURED" }, 503);
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File))
      return json({ error: "Attach an image file." }, 400);
    const check = validateImageUpload(file.type, file.size);
    if (!check.ok) return json({ error: check.error }, 400);
    const input = Buffer.from(await file.arrayBuffer());
    const base = `products/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const [large, card] = await Promise.all([
      sharp(input).rotate().resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 82 }).toBuffer(),
      sharp(input).rotate().resize({ width: 800, withoutEnlargement: true })
        .webp({ quality: 80 }).toBuffer(),
    ]);
    const [url, cardUrl] = await Promise.all([
      uploadProductImage(`${base}-1600.webp`, large),
      uploadProductImage(`${base}-800.webp`, card),
    ]);
    return json({ url, cardUrl }, 201);
  } catch (err) {
    return serverError(err);
  }
}

/** Remove an uploaded image from storage (cleanup, logged). */
export async function DELETE(req: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const body = await readJson(req);
  const url = typeof body.url === "string" ? body.url : "";
  if (!url) return json({ error: "url is required" }, 400);
  const deleted = await deleteStoredImage(url);
  await auditLog(gate.user.email, "upload.delete", url, { entity: "upload", actorRole: "super_admin" });
  return json({ deleted });
}
