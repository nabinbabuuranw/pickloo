import { requireAdmin } from "@/lib/server/auth";
import {
  clientErrorResponse, guardDb, json, readJson, serverError,
} from "@/lib/server/http";
import {
  listGallery, replaceGalleryList, upsertGalleryImage,
} from "@/lib/server/gallery";

export const dynamic = "force-dynamic";

/**
 * Gallery admin API (static segment wins over /api/admin/[resource]).
 * GET list · POST upsert one by URL · PUT replace the whole list
 * (transaction + audit; omitted rows are really deleted, blobs too).
 */
async function gate() {
  const guard = guardDb();
  if (guard) return { error: guard, admin: null };
  const admin = await requireAdmin();
  if (!admin.ok) return { error: json({ error: admin.error }, admin.status), admin: null };
  return { error: null, admin };
}

export async function GET() {
  const { error } = await gate();
  if (error) return error;
  try {
    return json({ data: await listGallery() });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: Request) {
  const { error, admin } = await gate();
  if (error) return error;
  try {
    const { row, created } = await upsertGalleryImage(
      await readJson(req), admin!.user.email, admin!.role);
    return json({ data: row, created }, created ? 201 : 200);
  } catch (err) {
    return clientErrorResponse(err) ?? serverError(err);
  }
}

export async function PUT(req: Request) {
  const { error, admin } = await gate();
  if (error) return error;
  try {
    const result = await replaceGalleryList(
      await readJson(req), admin!.user.email, admin!.role);
    return json({ data: result.items, deletedUrls: result.deletedUrls,
      blobsDeleted: result.blobsDeleted });
  } catch (err) {
    return clientErrorResponse(err) ?? serverError(err);
  }
}
