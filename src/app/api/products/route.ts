import { getCatalogue } from "@/lib/server/catalogue";
import { json } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";

/** Public catalogue: DB products when configured, code fallback otherwise. */
export async function GET(req: Request) {
  const limit = rateLimit(clientKey(req, "products"), 120, 60 * 1000);
  if (!limit.ok) return json({ error: "Too many requests." }, 429);
  const { products, categories, fromDb, degraded, stale } = await getCatalogue();
  return json({ products, categories, fromDb, degraded, stale });
}
