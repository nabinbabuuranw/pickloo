import { json } from "@/lib/server/http";
import { paymentGatewayNames, sweepExpiredPayments } from "@/lib/server/payments";
export const dynamic = "force-dynamic";
/** Configured gateway names only. Also the lazy expiry sweep trigger. */
export async function GET() {
  await sweepExpiredPayments().catch(() => 0);
  return json({ gateways: paymentGatewayNames() });
}
