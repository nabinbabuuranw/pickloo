import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import {
  areaBodySchema, deleteDeliveryArea, updateDeliveryArea,
} from "@/lib/server/delivery-areas";

export const dynamic = "force-dynamic";

const CLIENT_ERROR = /already exists|Unknown district|characters|whole number|ETA must|Zone grouping/i;

export async function PATCH(
  req: Request, { params }: { params: Promise<{ id: string }> },
) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = areaBodySchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid delivery area details." }, 400);
  const { id } = await params;
  try {
    const area = await updateDeliveryArea(
      Number(id),
      { sortOrder: 0, zoneId: null, zoneName: "", ...parsed.data },
      gate.user.email);
    if (!area) return json({ error: "Delivery area not found." }, 404);
    return json({ area });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return CLIENT_ERROR.test(message)
      ? json({ error: message }, 400) : serverError(err);
  }
}

export async function DELETE(
  _req: Request, { params }: { params: Promise<{ id: string }> },
) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const { id } = await params;
  try {
    const removed = await deleteDeliveryArea(Number(id), gate.user.email);
    if (!removed) return json({ error: "Delivery area not found." }, 404);
    return json({ ok: true });
  } catch (err) { return serverError(err); }
}
