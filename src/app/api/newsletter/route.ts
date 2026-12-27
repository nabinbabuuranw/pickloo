import { newsletterSchema, fieldErrors } from "@/lib/validation";
import { query } from "@/lib/server/db";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const guard = guardDb();
  if (guard) return guard;
  const limit = rateLimit(clientKey(req, "newsletter"), 5, 10 * 60 * 1000);
  if (!limit.ok)
    return json({ error: "Too many requests. Please wait and try again." }, 429);
  const parsed = newsletterSchema.safeParse(await readJson(req));
  if (!parsed.success)
    return json({ error: "Invalid email", fields: fieldErrors(parsed.error) }, 400);
  try {
    await query(
      "INSERT INTO newsletter_subscribers (email) VALUES ($1) ON CONFLICT (email) DO NOTHING",
      [parsed.data.email.toLowerCase()],
    );
    return json({ ok: true }, 201);
  } catch (err) {
    return serverError(err);
  }
}
