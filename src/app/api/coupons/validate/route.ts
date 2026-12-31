import { z } from "zod";
import { getCatalogue, getDbCoupons } from "@/lib/server/catalogue";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { priceOrder } from "@/lib/server/pricing";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  couponCode: z.string().trim().min(1, "Enter a coupon code").max(40),
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(100),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1, "Cart is empty")
    .max(20),
});

/**
 * POST /api/coupons/validate — price a coupon against the current cart
 * WITHOUT creating an order. Uses the exact same priceOrder (DB catalogue
 * + DB coupons) as order creation, so the discount shown at apply time is
 * the discount the order transaction will compute. The order POST still
 * re-prices and re-checks everything (incl. usage limits, which only the
 * order transaction can enforce atomically) — this endpoint is a preview,
 * never a reservation.
 *
 * A coupon that does not apply (unknown / not active / expired / below
 * minimum) is a normal 200 answer { ok: false, error }, not an HTTP
 * error; malformed requests are 400.
 */
export async function POST(req: Request) {
  const limit = rateLimit(clientKey(req, "coupon-validate"), 30, 10 * 60 * 1000);
  if (!limit.ok)
    return json(
      { ok: false, error: "Too many coupon checks. Please wait and try again." },
      429,
    );
  const raw = await readJson(req);
  // Accept `code` as an alias for `couponCode`.
  const parsed = bodySchema.safeParse({
    couponCode: raw.couponCode ?? raw.code,
    items: raw.items,
  });
  if (!parsed.success)
    return json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid coupon check" },
      400,
    );
  const guard = guardDb();
  if (guard) return guard;
  try {
    const [{ products }, coupons] = await Promise.all([
      getCatalogue({ bypassCache: true }),
      getDbCoupons(),
    ]);
    const priced = priceOrder(
      parsed.data.items,
      parsed.data.couponCode,
      new Date(),
      products.map((p) => ({
        slug: p.slug, name: p.name,
        weightGrams: p.weightGrams, pricePaisa: p.pricePaisa,
      })),
      coupons,
    );
    if (priced.couponError || !priced.couponCode || priced.discountPaisa <= 0)
      return json({
        ok: false,
        error: priced.couponError || "This coupon does not apply to your cart.",
        subtotalPaisa: priced.subtotalPaisa,
        discountPaisa: 0,
        totalPaisa: priced.subtotalPaisa,
      });
    return json({
      ok: true,
      couponCode: priced.couponCode,
      subtotalPaisa: priced.subtotalPaisa,
      discountPaisa: priced.discountPaisa,
      totalPaisa: priced.totalPaisa,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/Unknown product|no items/i.test(message))
      return json({ ok: false, error: "Your cart could not be priced. Please reload and try again." }, 400);
    return serverError(err);
  }
}
