import { listUserOrders } from "@/lib/server/orders";
import { getSessionUser } from "@/lib/server/auth";
import { guardDb, json, serverError } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const guard = guardDb();
  if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  try {
    return json({ orders: await listUserOrders(user.userId) });
  } catch (err) {
    return serverError(err);
  }
}
