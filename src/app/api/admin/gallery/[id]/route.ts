import { requireAdmin } from "@/lib/server/auth";
import {
  clientErrorResponse, guardDb, json, readJson, serverError,
} from "@/lib/server/http";
import { deleteGalleryImage, patchGalleryImage } from "@/lib/server/gallery";

export const dynamic = "force-dynamic";

/**
 * One gallery image: PATCH edits fields (isActive:false is the
 * deactivate action — the row stays), DELETE is the real delete
 * (row + uploaded blob). The two are deliberately separate.
 */
async function gate(id: string) {
  const guard = guardDb();
  if (guard) return { error: guard, admin: null, numericId: 0 };
  const admin = await requireAdmin();
  if (!admin.ok)
    return { error: json({ error: admin.error }, admin.status), admin: null, numericId: 0 };
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0)
    return { error: json({ error: "Invalid gallery id" }, 400), admin: null, numericId: 0 };
  return { error: null, admin, numericId };
}

export async function PATCH(
  req: Request, { params }: { params: Promise<{ id: string }> },
) {
  const { error, admin, numericId } = await gate((await params).id);
  if (error) return error;
  try {
    const updated = await patchGalleryImage(
      numericId, await readJson(req), admin!.user.email, admin!.role);
    if (!updated) return json({ error: "Not found" }, 404);
    return json({ data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/duplicate key|unique/i.test(message))
      return json({ error: "Another gallery image already uses that URL." }, 409);
    return clientErrorResponse(err) ?? serverError(err);
  }
}

export async function DELETE(
  _req: Request, { params }: { params: Promise<{ id: string }> },
) {
  const { error, admin, numericId } = await gate((await params).id);
  if (error) return error;
  try {
    const deleted = await deleteGalleryImage(
      numericId, admin!.user.email, admin!.role);
    if (!deleted) return json({ error: "Not found" }, 404);
    return json({ ok: true, deleted });
  } catch (err) {
    return clientErrorResponse(err) ?? serverError(err);
  }
}
