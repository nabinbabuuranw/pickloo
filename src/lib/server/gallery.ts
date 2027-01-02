import { z } from "zod";
import { query, withTransaction } from "./db";
import { auditLog } from "./audit";
import {
  isValidBlurDataUrl, MAX_ALT_LENGTH, MAX_BLUR_DATA_URL_LENGTH,
  orphanedImageUrls,
} from "@/lib/image-upload";
import { deleteStoredImages } from "./image-storage";

/**
 * Gallery admin operations. `url` is the identity (UNIQUE in the
 * table): create upserts on it, and the whole-list PUT upserts every
 * entry in list order (sort_order = position), deletes rows omitted
 * from the list, and writes its audit row inside the same
 * transaction. Blob cleanup for removed/replaced uploaded files runs
 * after commit (storage is not transactional) and is best-effort;
 * site-path seed photos are never blob-deleted. Server-only.
 */
export const galleryItemSchema = z.object({
  id: z.number().int().positive().nullable().optional(),
  url: z.string().trim().min(1).max(1000)
    .refine((v) => v.startsWith("/") || /^https?:\/\//.test(v),
      "Image must be a site path or http(s) URL"),
  caption: z.string().trim().max(300).optional(),
  alt: z.string().trim().max(MAX_ALT_LENGTH).optional(),
  blurDataUrl: z.string().max(MAX_BLUR_DATA_URL_LENGTH)
    .refine((v) => v === "" || isValidBlurDataUrl(v),
      "Blur placeholder must be a small inline image data URL")
    .optional(),
  sortOrder: z.number().int().min(-1000).max(10000).optional(),
  isActive: z.boolean().optional(),
});

export const galleryListSchema = z.object({
  items: z.array(galleryItemSchema).max(60),
}).refine(
  (d) => new Set(d.items.map((i) => i.url)).size === d.items.length,
  { message: "Gallery URLs must be unique — the same URL upserts one entry" },
).refine(
  (d) => {
    const ids = d.items.map((i) => i.id).filter((id) => id != null);
    return new Set(ids).size === ids.length;
  },
  { message: "Gallery ids must be unique" },
);

export type GalleryItemInput = z.infer<typeof galleryItemSchema>;

const altOf = (d: GalleryItemInput) =>
  d.alt?.trim() || d.caption?.trim() || "Pickloo gallery photo";

export async function listGallery() {
  return query("SELECT * FROM gallery_images ORDER BY sort_order, id");
}

/** Create-or-update one image by URL (POST /api/admin/gallery). */
export async function upsertGalleryImage(
  body: unknown, actor: string, actorRole = "",
) {
  const d = galleryItemSchema.parse(body);
  const [before] = await query(
    "SELECT * FROM gallery_images WHERE url = $1", [d.url]);
  const rows = await query(
    `INSERT INTO gallery_images (url, caption, sort_order, is_active, alt, blur_data_url)
     VALUES ($1,$2,
       COALESCE($3, (SELECT COALESCE(MAX(sort_order),-1)+1 FROM gallery_images)),
       $4,$5,$6)
     ON CONFLICT (url) DO UPDATE SET
       caption = EXCLUDED.caption,
       sort_order = CASE WHEN $3::int IS NULL
         THEN gallery_images.sort_order ELSE EXCLUDED.sort_order END,
       is_active = EXCLUDED.is_active,
       alt = EXCLUDED.alt,
       blur_data_url = CASE WHEN EXCLUDED.blur_data_url = ''
         THEN gallery_images.blur_data_url ELSE EXCLUDED.blur_data_url END,
       updated_at = now()
     RETURNING *`,
    [d.url, d.caption ?? "", d.sortOrder ?? null, d.isActive ?? true,
     altOf(d), d.blurDataUrl ?? ""]);
  await auditLog(actor, before ? "gallery.update" : "gallery.create", d.url, {
    entity: "gallery", entityId: String(rows[0].id), actorRole,
    before: before ?? null, after: rows[0],
  });
  return { row: rows[0], created: !before };
}

/**
 * Replace the whole gallery list (PUT /api/admin/gallery): upsert by
 * URL in payload order, delete omitted rows, audit — one transaction.
 * Uploaded blobs of deleted rows are removed after commit.
 */
export async function replaceGalleryList(
  body: unknown, actor: string, actorRole = "",
) {
  const { items } = galleryListSchema.parse(body);
  const result = await withTransaction(async (client) => {
    const before = (await client.query(
      "SELECT * FROM gallery_images ORDER BY sort_order, id FOR UPDATE",
    )).rows;
    const keptUrls = items.map((i) => i.url);
    const deleted = before.filter((r) => !keptUrls.includes(r.url));
    if (deleted.length)
      await client.query(
        "DELETE FROM gallery_images WHERE id = ANY($1::bigint[])",
        [deleted.map((r) => r.id)]);
    const saved = [];
    for (const [index, item] of items.entries()) {
      const rows = await client.query(
        `INSERT INTO gallery_images (url, caption, sort_order, is_active, alt, blur_data_url)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (url) DO UPDATE SET
           caption = EXCLUDED.caption, sort_order = EXCLUDED.sort_order,
           is_active = EXCLUDED.is_active, alt = EXCLUDED.alt,
           blur_data_url = CASE WHEN EXCLUDED.blur_data_url = ''
             THEN gallery_images.blur_data_url ELSE EXCLUDED.blur_data_url END,
           updated_at = now()
         RETURNING *`,
        [item.url, item.caption ?? "", index, item.isActive ?? true,
         altOf(item), item.blurDataUrl ?? ""]);
      saved.push(rows.rows[0]);
    }
    // Audit inside the transaction: the list change and its record
    // commit or roll back together.
    await client.query(
      `INSERT INTO audit_logs
         (actor, action, detail, entity, entity_id, actor_role, before_json, after_json)
       VALUES ($1,'gallery.replace',$2,'gallery','',$3,$4::jsonb,$5::jsonb)`,
      [actor,
       `${saved.length} image(s), ${deleted.length} removed`,
       actorRole,
       JSON.stringify({ urls: before.map((r) => r.url) }),
       JSON.stringify({ urls: keptUrls })]);
    return { saved, deletedUrls: deleted.map((r) => r.url as string) };
  });
  const blobTargets = orphanedImageUrls(
    result.deletedUrls.map((url) => ({ url })),
    items.map((i) => ({ url: i.url })));
  const blobsDeleted = blobTargets.length
    ? await deleteStoredImages(blobTargets) : 0;
  return {
    items: result.saved,
    deletedUrls: result.deletedUrls,
    blobsDeleted,
  };
}

/** Patch one image (caption/alt/url/order/active). Deactivate is a
 *  PATCH with isActive:false — separate from the real DELETE. */
export async function patchGalleryImage(
  id: number, body: unknown, actor: string, actorRole = "",
) {
  const d = galleryItemSchema.partial().parse(body);
  const [before] = await query(
    "SELECT * FROM gallery_images WHERE id = $1", [id]);
  if (!before) return null;
  const rows = await query(
    `UPDATE gallery_images SET url = COALESCE($2,url),
       caption = COALESCE($3,caption), sort_order = COALESCE($4,sort_order),
       is_active = COALESCE($5,is_active), alt = COALESCE($6,alt),
       blur_data_url = COALESCE($7,blur_data_url), updated_at = now()
     WHERE id = $1 RETURNING *`,
    [id, d.url ?? null, d.caption ?? null, d.sortOrder ?? null,
     d.isActive ?? null, d.alt ?? null, d.blurDataUrl ?? null]);
  if (d.url && d.url !== before.url)
    void deleteStoredImages(
      orphanedImageUrls([{ url: before.url }], [{ url: d.url }]));
  const deactivating = d.isActive === false && before.is_active;
  await auditLog(actor,
    deactivating ? "gallery.deactivate" : "gallery.update", String(id), {
      entity: "gallery", entityId: String(id), actorRole,
      before, after: rows[0],
    });
  return rows[0];
}

/**
 * Real delete: the row is removed in a transaction with its audit
 * row, then the uploaded blob (and its 800px sibling) is deleted
 * from storage. Site-path seed photos have no blob to delete.
 */
export async function deleteGalleryImage(
  id: number, actor: string, actorRole = "",
) {
  const deleted = await withTransaction(async (client) => {
    const before = (await client.query(
      "SELECT * FROM gallery_images WHERE id = $1 FOR UPDATE", [id],
    )).rows[0];
    if (!before) return null;
    await client.query("DELETE FROM gallery_images WHERE id = $1", [id]);
    await client.query(
      `INSERT INTO audit_logs
         (actor, action, detail, entity, entity_id, actor_role, before_json, after_json)
       VALUES ($1,'gallery.delete',$2,'gallery',$3,$4,$5::jsonb,NULL)`,
      [actor, before.url, String(id), actorRole,
       JSON.stringify(before)]);
    return before;
  });
  if (!deleted) return null;
  const blobTargets = orphanedImageUrls([{ url: deleted.url }], []);
  const blobsDeleted = blobTargets.length
    ? await deleteStoredImages(blobTargets) : 0;
  return {
    id, url: deleted.url as string,
    blobApplicable: blobTargets.length > 0, blobsDeleted,
  };
}
