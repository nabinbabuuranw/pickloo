import { adminArchive, adminUpdate } from "@/lib/server/admin-resources";
import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";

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
      resource, decodeURIComponent(id), await readJson(req), admin.user.email);
    if (!updated) return json({ error: "Not found" }, 404);
    return json({ data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/not supported/i.test(message)) return json({ error: message }, 404);
    return json({ error: message || "Invalid data" }, 400);
  }
}

/** Archive/deactivate (never hard-delete commerce records). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ resource: string; id: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  const { resource, id } = await params;
  try {
    const done = await adminArchive(resource, decodeURIComponent(id), admin.user.email);
    if (!done) return json({ error: "Not found" }, 404);
    return json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/not supported/i.test(message)) return json({ error: message }, 404);
    return serverError(err);
  }
}
