import { trackOrderSchema, fieldErrors } from "@/lib/validation";
import { getOrderByIdAndPhone } from "@/lib/server/orders";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";

/** Track a real order by id + phone (both must match). */
export async function POST(req: Request) {
  const guard = guardDb();
  if (guard) return guard;
  const limit = rateLimit(clientKey(req, "track"), 30, 10 * 60 * 1000);
  if (!limit.ok)
    return json({ error: "Too many requests. Please wait and try again." }, 429);
  const parsed = trackOrderSchema.safeParse(await readJson(req));
  if (!parsed.success)
    return json({ error: "Invalid request", fields: fieldErrors(parsed.error) }, 400);
  try {
    const order = await getOrderByIdAndPhone(
      parsed.data.orderReference,
      parsed.data.phone,
    );
    if (!order)
      return json(
        { error: "No order matches that ID and phone number." },
        404,
      );
    return json({ order });
  } catch (err) {
    return serverError(err);
  }
}
