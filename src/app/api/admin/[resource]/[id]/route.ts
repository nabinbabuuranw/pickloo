import {
  adminArchive, adminRestore, adminUpdate,
} from "@/lib/server/admin-resources";
import { requireAdmin } from "@/lib/server/auth";
import {
  clientErrorResponse, guardDb, json, readJson, serverError,
} from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ resource: string; id: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  const { resource, id } = await params;
  try {
    const updated = await adminUpdate(
      resource, decodeURIComponent(id), await readJson(req),
      admin.user.email, admin.role);
    if (!updated) return json({ error: "Not found" }, 404);
    return json({ data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/not supported/i.test(message)) return json({ error: message }, 404);
    return clientErrorResponse(err) ?? serverError(err);
  }
}

/**
 * Archive/restore actions: POST {action:"archive", redirectTo?} or
 * {action:"restore"} (products). Archive is the only product delete;
 * restore returns the product as an inactive draft.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ resource: string; id: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  const { resource, id } = await params;
  const body = await readJson(req);
  try {
    if (body.action === "restore") {
      const restored = await adminRestore(
        resource, decodeURIComponent(id), admin.user.email, admin.role);
      if (!restored)
        return json({ error: "Not found or not archived" }, 404);
      return json({ data: restored });
    }
    if (body.action === "archive") {
      const done = await adminArchive(
        resource, decodeURIComponent(id), admin.user.email, admin.role,
        { redirectTo: typeof body.redirectTo === "string"
            ? body.redirectTo : undefined });
      if (!done) return json({ error: "Not found" }, 404);
      return json({ ok: true });
    }
    return json({ error: 'action must be "archive" or "restore"' }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/not supported/i.test(message)) return json({ error: message }, 404);
    return clientErrorResponse(err) ?? serverError(err);
  }
}

/** Archive/deactivate (never hard-delete commerce records). */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ resource: string; id: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  const { resource, id } = await params;
  const redirectTo = new URL(req.url).searchParams.get("redirectTo") ?? undefined;
  try {
    const done = await adminArchive(
      resource, decodeURIComponent(id), admin.user.email, admin.role,
      { redirectTo });
    if (!done) return json({ error: "Not found" }, 404);
    return json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/not supported/i.test(message)) return json({ error: message }, 404);
    return clientErrorResponse(err) ?? serverError(err);
  }
}
