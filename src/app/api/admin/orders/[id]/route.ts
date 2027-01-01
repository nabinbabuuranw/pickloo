import { z } from "zod";
import { getOrderById, updateOrderStatus } from "@/lib/server/orders";
import { requireAdmin } from "@/lib/server/auth";
import { ORDER_STATUSES } from "@/lib/order-status";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { auditLog } from "@/lib/server/audit";
import { adminArchive } from "@/lib/server/admin-resources";
import { listPaymentAttempts } from "@/lib/server/payments";
import { query } from "@/lib/server/db";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  status: z.enum(ORDER_STATUSES as [string, ...string[]]),
  note: z.string().max(500).optional(),
});

/** Admin order detail: order + payment attempts + refunds. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  const { id } = await params;
  const order = await getOrderById(id).catch(() => null);
  if (!order) return json({ error: "Order not found" }, 404);
  const [attempts, refunds] = await Promise.all([
    listPaymentAttempts(id),
    query("SELECT * FROM refunds WHERE order_id = $1 ORDER BY created_at", [id]).catch(() => []),
  ]);
  return json({ order, attempts, refunds });
}

/** Admin status update — transitions enforced server-side. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid status" }, 400);
  try {
    const { id } = await params;
    const before = await getOrderById(id).catch(() => null);
    const order = await updateOrderStatus(
      id,
      parsed.data.status as never,
      admin.user.email || "admin",
      parsed.data.note ?? "",
    );
    await auditLog(admin.user.email, "order.status", `${id} -> ${parsed.data.status}`, {
      entity: "order", entityId: id, actorRole: "super_admin",
      before: before ? { status: before.status, paymentStatus: before.paymentStatus } : null,
      after: { status: order.status, paymentStatus: order.paymentStatus },
    });
    return json({ order });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/not found/i.test(message)) return json({ error: message }, 404);
    if (/Invalid order transition/i.test(message))
      return json({ error: message }, 409);
    return serverError(err);
  }
}

/** Archive a cancelled order (remove from working list, never delete). */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  const { id } = await params;
  try {
    const done = await adminArchive("orders", id, admin.user.email, admin.role);
    if (!done) return json({ error: "Order not found or not a cancelled, unarchived order" }, 404);
    return json({ ok: true });
  } catch (err) { return serverError(err); }
}
