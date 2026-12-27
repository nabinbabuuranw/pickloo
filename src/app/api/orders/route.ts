import { z } from "zod";
import { checkoutSchema, fieldErrors } from "@/lib/validation";
import { createOrder } from "@/lib/server/orders";
import { getSessionUser } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  customer: checkoutSchema,
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(100),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1, "Cart is empty")
    .max(20),
  couponCode: z.string().max(40).optional(),
  idempotencyKey: z.string().min(8).max(100).optional(),
});

/** Create a REAL Cash-on-Delivery order. Prices are computed server-side. */
export async function POST(req: Request) {
  const guard = guardDb();
  if (guard) return guard;
  const limit = rateLimit(clientKey(req, "orders"), 10, 10 * 60 * 1000);
  if (!limit.ok)
    return json({ error: "Too many order attempts. Please wait and try again." }, 429);
  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success)
    return json(
      { error: "Invalid order", fields: fieldErrors(parsed.error) },
      400,
    );
  try {
    const user = await getSessionUser();
    const order = await createOrder(
      parsed.data.customer,
      parsed.data.items,
      parsed.data.couponCode ?? "",
      user?.userId ?? null,
      parsed.data.idempotencyKey,
    );
    return json({ order }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/coupon|Unknown product|no items|out of stock|left in stock|unavailable/i.test(message))
      return json({ error: message }, 400);
    return serverError(err);
  }
}
