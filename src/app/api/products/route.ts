import { getCatalogue } from "@/lib/server/catalogue";
import { json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** Public catalogue: DB products when configured, code fallback otherwise. */
export async function GET() {
  const { products, categories, fromDb, degraded, stale } = await getCatalogue();
  return json({ products, categories, fromDb, degraded, stale });
}
