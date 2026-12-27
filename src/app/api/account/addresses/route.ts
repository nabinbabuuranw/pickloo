import { z } from "zod";
import { NEPAL_PROVINCES } from "@/lib/validation";
import { createAddress, listAddresses } from "@/lib/server/addresses";
import { getSessionUser } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(60),
  province: z.enum(NEPAL_PROVINCES),
  district: z.string().trim().min(2).max(80),
  municipality: z.string().trim().min(2).max(80),
  ward: z.string().trim().max(10).optional(),
  locality: z.string().trim().min(2).max(120),
  address: z.string().trim().min(2).max(300),
  isDefault: z.boolean().optional(),
});

export async function GET() {
  const guard = guardDb();
  if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  try {
    return json({ addresses: await listAddresses(user.userId) });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: Request) {
  const guard = guardDb();
  if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  const parsed = addressSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid address" }, 400);
  try {
    return json({ address: await createAddress(user.userId, parsed.data) }, 201);
  } catch (err) {
    return serverError(err);
  }
}
