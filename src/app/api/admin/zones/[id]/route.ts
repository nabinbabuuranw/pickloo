import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { deleteDeliveryZone, updateDeliveryZone, zoneBodySchema } from "@/lib/server/delivery-zones";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request, { params }: { params: Promise<{ id: string }> },
) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = zoneBodySchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid zone details." }, 400);
  const { id } = await params;
  try {
    const zone = await updateDeliveryZone(Number(id), parsed.data, gate.user.email);
    if (!zone) return json({ error: "Zone not found." }, 404);
    return json({ zone });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return /already exists|Unknown district|active zone|characters|whole number/i.test(message)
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
    const removed = await deleteDeliveryZone(Number(id), gate.user.email);
    if (!removed) return json({ error: "Zone not found." }, 404);
    return json({ ok: true });
  } catch (err) { return serverError(err); }
}
