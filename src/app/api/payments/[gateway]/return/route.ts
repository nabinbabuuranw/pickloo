import { NextResponse } from "next/server";
import { SITE } from "@/lib/site";
import { GATEWAYS, type GatewayId } from "@/lib/payments";
import { verifyAttempt } from "@/lib/server/payments";
export const dynamic = "force-dynamic";
/**
 * Provider browser return. Every query parameter except our attempt
 * id is ignored — success is decided only by the server-to-server
 * status/lookup call inside verifyAttempt().
 */
export async function GET(req: Request, { params }: { params: Promise<{ gateway: string }> }) {
  const { gateway } = await params;
  const attempt = new URL(req.url).searchParams.get("attempt") ?? "";
  const result = (state: string, order = "") =>
    NextResponse.redirect(`${SITE.url}/payment/result?state=${state}${order ? `&order=${encodeURIComponent(order)}` : ""}`);
  if (!(GATEWAYS as readonly string[]).includes(gateway) || !attempt)
    return result("failed");
  try {
    const outcome = await verifyAttempt(attempt);
    return result(
      outcome.outcome === "paid" || outcome.outcome === "already_paid" ? "paid"
        : outcome.outcome === "pending" ? "pending" : "failed",
      outcome.orderId);
  } catch {
    return result("pending");
  }
}
