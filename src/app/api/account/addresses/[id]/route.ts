import { deleteAddress, updateAddress } from "@/lib/server/addresses";
import { addressSchema } from "../route";
import { getSessionUser } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  const parsed = addressSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid address" }, 400);
  try {
    const { id } = await params;
    const address = await updateAddress(user.userId, id, parsed.data);
    if (!address) return json({ error: "Address not found." }, 404);
    return json({ address });
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  try {
    const { id } = await params;
    const deleted = await deleteAddress(user.userId, id);
    if (!deleted) return json({ error: "Address not found." }, 404);
    return json({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}
