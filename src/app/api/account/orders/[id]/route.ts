import { z } from "zod";
import { getOrderById, updateOrderStatus } from "@/lib/server/orders";
import { getSessionUser } from "@/lib/server/auth";
import { canCustomerCancel, canCustomerRequestReturn } from "@/lib/order-status";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { createTicket } from "@/lib/server/support";

export const dynamic = "force-dynamic";

async function ownedOrder(id: string) {
  const user = await getSessionUser();
  if (!user) return { error: json({ error: "Sign in first." }, 401) };
  const order = await getOrderById(id);
  if (!order || order.clerkUserId !== user.userId)
    return { error: json({ error: "Order not found." }, 404) };
  return { user, order };
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  try {
    const { id } = await params;
    const result = await ownedOrder(id);
    if ("error" in result) return result.error;
    return json({ order: result.order });
  } catch (err) {
    return serverError(err);
  }
}

const patchSchema = z.object({ action: z.enum(["cancel", "return"]) });

/** Customer cancellation (Pending/Confirmed) or return request (Delivered). */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid action" }, 400);
  try {
    const { id } = await params;
    const result = await ownedOrder(id);
    if ("error" in result) return result.error;
    const { order } = result;
    if (parsed.data.action === "cancel") {
      if (!canCustomerCancel(order.status))
        return json(
          { error: "Cancellation is only available while Pending or Confirmed." },
          409,
        );
      const updated = await updateOrderStatus(id, "cancelled", "customer", "Cancellation requested by customer");
      await createTicket(result.user, {
        subject: `Cancellation — order ${id}`, category: "Order cancellation",
        priority: "normal", orderId: id,
        body: `Customer cancelled order ${id} from their account. Stock was restored where it had been deducted.`,
      }).catch(() => {});
      return json({ order: updated });
    }
    if (!canCustomerRequestReturn(order.status))
      return json(
        { error: "Returns can only be requested after delivery." },
        409,
      );
    const updated = await updateOrderStatus(id, "return_requested", "customer", "Return requested by customer");
    await createTicket(result.user, {
      subject: `Return request — order ${id}`, category: "Return / refund",
      priority: "normal", orderId: id,
      body: `Customer requested a return for delivered order ${id}. Support: arrange pickup/inspection, then mark Returned and record any refund in Finance.`,
    }).catch(() => {});
    return json({ order: updated });
  } catch (err) {
    return serverError(err);
  }
}
