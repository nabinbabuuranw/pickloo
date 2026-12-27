import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { duplicateRateCard } from "@/lib/server/delivery-areas";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  fromDistrict: z.string().trim().min(2).max(60),
  toDistrict: z.string().trim().min(2).max(60),
});

/** Copy one district's rate card to another (admin-chosen) district. */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Choose both districts." }, 400);
  try {
    const result = await duplicateRateCard(
      parsed.data.fromDistrict, parsed.data.toDistrict, gate.user.email);
    return json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return /Unknown district|different district|no delivery areas/i.test(message)
      ? json({ error: message }, 400) : serverError(err);
  }
}
