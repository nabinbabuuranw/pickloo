/**
 * Client side of POST /api/coupons/validate. The server prices the coupon
 * with the same priceOrder used for real orders — the client never
 * computes a discount itself, it only displays what the server returned.
 * The applied code itself lives in the shared store (store-provider), so
 * cart and checkout always show the same code.
 */
export interface CouponValidationResult {
  ok: boolean;
  code: string;
  discountPaisa: number;
  subtotalPaisa: number;
  totalPaisa: number;
  error: string;
}

const FALLBACK_ERROR =
  "This coupon could not be checked right now — please try again in a moment.";

/** Identity of a validation: code + exact cart contents it was priced for. */
export function couponSignature(
  code: string,
  items: { productId: string; quantity: number }[],
): string {
  const lines = items
    .map((i) => `${i.productId}:${i.quantity}`)
    .sort()
    .join(",");
  return `${code.trim().toUpperCase()}|${lines}`;
}

/** Parse a validate response; anything malformed is a shown error, never a discount. */
export function parseCouponValidation(
  body: unknown,
  fallbackCode = "",
): CouponValidationResult {
  const fail = (error: string): CouponValidationResult => ({
    ok: false,
    code: fallbackCode.trim().toUpperCase(),
    discountPaisa: 0,
    subtotalPaisa: 0,
    totalPaisa: 0,
    error,
  });
  if (!body || typeof body !== "object") return fail(FALLBACK_ERROR);
  const b = body as Record<string, unknown>;
  if (b.code === "DB_NOT_CONFIGURED") return fail(FALLBACK_ERROR);
  const discount =
    typeof b.discountPaisa === "number" && Number.isFinite(b.discountPaisa)
      ? Math.max(0, Math.floor(b.discountPaisa))
      : 0;
  if (b.ok === true && discount > 0 && typeof b.couponCode === "string" && b.couponCode) {
    return {
      ok: true,
      code: b.couponCode.trim().toUpperCase(),
      discountPaisa: discount,
      subtotalPaisa: typeof b.subtotalPaisa === "number" ? b.subtotalPaisa : 0,
      totalPaisa: typeof b.totalPaisa === "number" ? b.totalPaisa : 0,
      error: "",
    };
  }
  const message =
    (typeof b.error === "string" && b.error) ||
    (typeof b.couponError === "string" && b.couponError) ||
    FALLBACK_ERROR;
  return fail(message);
}

export async function fetchCouponValidation(
  code: string,
  items: { productId: string; quantity: number }[],
): Promise<CouponValidationResult> {
  try {
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ couponCode: code.trim().toUpperCase(), items }),
    });
    return parseCouponValidation(await res.json().catch(() => null), code);
  } catch {
    return {
      ok: false,
      code: code.trim().toUpperCase(),
      discountPaisa: 0,
      subtotalPaisa: 0,
      totalPaisa: 0,
      error: "Could not check this coupon — check your connection and try again.",
    };
  }
}
