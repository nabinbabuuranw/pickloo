import { dbConfigured } from "@/lib/server/db";
import { clerkServerConfigured } from "@/lib/server/auth";
import { catalogueHealth, pingCatalogue } from "@/lib/server/catalogue";
import { buildHealthStatus } from "@/lib/health";
import { json } from "@/lib/server/http";
import { ownerEmailConfigured } from "@/lib/server/notifications";
import { SITE } from "@/lib/site";
import { paymentGatewayNames } from "@/lib/server/payments";
import { notificationChannels } from "@/lib/server/notify-order";
import { requireAdmin } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

/**
 * Lets client pages choose real vs clearly-labelled demo flows, and
 * reports honest degradation: a configured DB is pinged live, and a
 * catalogue running on its code fallback is flagged. No error detail
 * or connection information is exposed.
 */
export async function GET() {
  const dbState = dbConfigured ? await pingCatalogue() : null;
  const status = buildHealthStatus({
      dbConfigured,
      dbState,
      catalogueDegraded: catalogueHealth().degraded,
      catalogueStale: catalogueHealth().stale,
      clerkConfigured: clerkServerConfigured,
      ownerEmailConfigured: ownerEmailConfigured(),
      siteUrl: SITE.url,
      paymentGateways: paymentGatewayNames(),
      notificationChannels: notificationChannels(),
    });
  // Public: ok only. Detail is admin-only.
  const admin = await requireAdmin().catch(() => null);
  return json(admin?.ok ? status : { ok: status.ok });
}
