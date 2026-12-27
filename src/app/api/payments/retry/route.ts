import { z } from "zod";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { getOrderByIdAndPhone } from "@/lib/server/orders";
import { initiatePayment, sweepExpiredPayments } from "@/lib/server/payments";
import { enabledGatewayNames } from "@/lib/server/gateway-settings";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
export const dynamic = "force-dynamic";
const schema = z.object({
  orderId: z.string().trim().min(3).max(64),
  phone: z.string().trim().min(7).max(20),
  gateway: z.enum(["esewa", "khalti", "fonepay"]),
});
/** New attempt for an unpaid online order (order id + phone proof). */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const limit = rateLimit(clientKey(req, "payment-retry"), 10, 10 * 60 * 1000);
  if (!limit.ok) return json({ error: "Too many attempts. Please wait." }, 429);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid retry request" }, 400);
  if (!(await enabledGatewayNames().catch(() => [] as string[])).includes(parsed.data.gateway))
    return json({ error: "That payment method is not available right now." }, 400);
  try {
    await sweepExpiredPayments().catch(() => 0);
    const order = await getOrderByIdAndPhone(parsed.data.orderId, parsed.data.phone);
    if (!order) return json({ error: "Order not found — check the order ID and phone." }, 404);
    if (order.paymentStatus === "paid")
      return json({ error: "This order is already paid." }, 409);
    if (order.status === "cancelled")
      return json({ error: "This order was cancelled. Please place a new order." }, 409);
    const payment = await initiatePayment(order, parsed.data.gateway);
    return json({ payment });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/could not|not available/i.test(message)) return json({ error: message }, 502);
    return serverError(err);
  }
}
