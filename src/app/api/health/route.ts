import { dbConfigured } from "@/lib/server/db";
import { clerkServerConfigured } from "@/lib/server/auth";
import { json } from "@/lib/server/http";
import { ownerEmailConfigured } from "@/lib/server/notifications";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Lets client pages choose real vs clearly-labelled demo flows. */
export function GET() {
  return json({ dbConfigured, clerkConfigured: clerkServerConfigured, ownerEmailConfigured: ownerEmailConfigured(), siteUrl: SITE.url });
}
