import { z } from "zod";
import { getSessionUser } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
import { claimOrder } from "@/lib/server/order-claim";
import { getOrderById } from "@/lib/server/orders";
export const dynamic = "force-dynamic";
const schema = z.object({
  orderId: z.string().trim().min(3).max(40),
  phone: z.string().trim().min(7).max(20),
  code: z.string().trim().regex(/^\d{6}$/),
});
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  if (!rateLimit(clientKey(req, "claim"), 5, 15 * 60 * 1000).ok ||
      !rateLimit(`claim-user:${user.userId}`, 5, 15 * 60 * 1000).ok)
    return json({ error: "Too many tries. Please wait and try again." }, 429);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success)
    return json({ error: "We could not match that order. Check the order ID, phone number and code." }, 404);
  try {
    const result = await claimOrder({ ...parsed.data, userId: user.userId });
    if (!result.ok) return json({ error: result.error }, result.status);
    const order = await getOrderById(result.orderId);
    return json({ order });
  } catch (err) { return serverError(err); }
}
