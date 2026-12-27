import { listAllOrders } from "@/lib/server/orders";
import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, serverError } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const guard = guardDb();
  if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  try {
    return json({ orders: await listAllOrders() });
  } catch (err) {
    return serverError(err);
  }
}
