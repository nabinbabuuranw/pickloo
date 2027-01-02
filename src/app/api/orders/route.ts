import { z } from "zod";
import { checkoutSchema, fieldErrors } from "@/lib/validation";
import { createOrder } from "@/lib/server/orders";
import { pingCatalogue } from "@/lib/server/catalogue";
import { SITE } from "@/lib/site";
import { getSessionUser } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
import { initiatePayment, sweepExpiredPayments } from "@/lib/server/payments";
import { StockLimitError } from "@/lib/server/stock";
import { enabledGatewayNames } from "@/lib/server/gateway-settings";
import { guestCheckoutAllowed } from "@/lib/checkout-gate";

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
  // Per-location delivery: area id only — any client-sent fee is
  // ignored (unknown fields are stripped; fee comes from the DB row).
  deliveryAreaId: z.number().int().positive().nullable().optional(),
});

/** Create a REAL order (COD or configured gateway). Prices server-side. */
export async function POST(req: Request) {
  // Lazy expiry sweep (also run by payments/methods + retry). A real
  // cron (e.g. Vercel Cron every 10 min hitting a sweep endpoint)
  // should replace this once configured — until then every order
  // attempt first releases expired unpaid holds and restores stock.
  await sweepExpiredPayments().catch(() => 0);
  const guard = guardDb();
  if (guard) return guard;
  const limit = rateLimit(clientKey(req, "orders"), 20, 10 * 60 * 1000);
  if (!limit.ok)
    return json({ error: "Too many order attempts. Please wait and try again." }, 429);
  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success)
    return json(
      { error: "Invalid order", fields: fieldErrors(parsed.error) },
      400,
    );
  // Refuse only when the database is genuinely down. A warming
  // (cold-start) database proceeds: createOrder's bootstrap waits
  // for it with transient-retry backoff instead of refusing a
  // customer who would have succeeded seconds later.
  const dbState = await pingCatalogue();
  if (dbState === "down")
    return json({ error: `Ordering is temporarily unavailable — please order on WhatsApp ${SITE.phoneDisplay} or call us. No order was placed.` }, 503);
  const method = parsed.data.customer.paymentMethod;
  if (method !== "cod" && !(await enabledGatewayNames().catch(() => [] as string[])).includes(method))
    return json({ error: "That payment method is not available right now. Please choose Cash on Delivery." }, 400);
  try {
    const user = await getSessionUser();
    // Owner rule: sign-in after details, before order creation. Server-enforced;
    // ALLOW_GUEST_CHECKOUT=true is the documented emergency opt-out only.
    if (!user && !guestCheckoutAllowed())
      return json({ error: "Sign in to place your order, so it is saved to your account and you can track it.", code: "LOGIN_REQUIRED" }, 401);
    const { order, claimCode } = await createOrder(
      parsed.data.customer,
      parsed.data.items,
      parsed.data.couponCode ?? "",
      user?.userId ?? "",
      parsed.data.idempotencyKey,
      method,
      parsed.data.deliveryAreaId ?? null,
    );
    if (method === "cod" || order.paymentStatus === "paid")
      return json({ order, claimCode }, 201);
    try {
      const payment = await initiatePayment(order, method);
      return json({ order, claimCode, payment }, 201);
    } catch (err) {
      // Order exists as payment_pending; customer retries payment,
      // never a fake success. Stock already deducted once.
      return json({ order, claimCode, paymentError: err instanceof Error ? err.message
        : "Payment could not be started. Please retry." }, 201);
    }
  } catch (err) {
    if (err instanceof StockLimitError)
      return json({ error: err.message, lines: err.lines }, 409);
    const message = err instanceof Error ? err.message : "";
    if (/coupon|Unknown product|no items|out of stock|pre-order|left in stock|unavailable|do not deliver|Minimum order|delivery area|Cash on Delivery is not available/i.test(message))
      return json({ error: message }, 400);
    return serverError(err);
  }
}
