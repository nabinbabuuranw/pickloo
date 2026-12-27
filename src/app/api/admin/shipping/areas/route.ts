import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import {
  areaBodySchema, createDeliveryArea, listDeliveryAreas,
} from "@/lib/server/delivery-areas";

export const dynamic = "force-dynamic";

const CLIENT_ERROR = /already exists|Unknown district|characters|whole number|ETA must|Zone grouping/i;

export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    return json({ areas: await listDeliveryAreas() });
  } catch (err) { return serverError(err); }
}

export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = areaBodySchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid delivery area details." }, 400);
  try {
    const area = await createDeliveryArea(
      { sortOrder: 0, zoneId: null, zoneName: "", ...parsed.data },
      gate.user.email);
    return json({ area }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return CLIENT_ERROR.test(message)
      ? json({ error: message }, 400) : serverError(err);
  }
}
