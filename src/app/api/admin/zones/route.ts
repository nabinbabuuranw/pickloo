import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { createDeliveryZone, listDeliveryZones, zoneBodySchema } from "@/lib/server/delivery-zones";

export const dynamic = "force-dynamic";

export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    return json({ zones: await listDeliveryZones() });
  } catch (err) { return serverError(err); }
}

export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = zoneBodySchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid zone details." }, 400);
  try {
    const zone = await createDeliveryZone(parsed.data, gate.user.email);
    return json({ zone }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return /already exists|Unknown district|active zone|characters|whole number/i.test(message)
      ? json({ error: message }, 400) : serverError(err);
  }
}
