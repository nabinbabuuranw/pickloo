import { json } from "@/lib/server/http";
import { sweepExpiredPayments } from "@/lib/server/payments";
import { enabledGatewayNames } from "@/lib/server/gateway-settings";
export const dynamic = "force-dynamic";
/** Gateways configured AND toggled on by owner. Lazy expiry sweep trigger. */
export async function GET() {
  await sweepExpiredPayments().catch(() => 0);
  return json({ gateways: await enabledGatewayNames().catch(() => [] as string[]) });
}
