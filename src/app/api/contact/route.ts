import { contactSchema, fieldErrors } from "@/lib/validation";
import { query } from "@/lib/server/db";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const guard = guardDb();
  if (guard) return guard;
  const limit = rateLimit(clientKey(req, "contact"), 5, 10 * 60 * 1000);
  if (!limit.ok)
    return json({ error: "Too many requests. Please wait and try again." }, 429);
  const parsed = contactSchema.safeParse(await readJson(req));
  if (!parsed.success)
    return json({ error: "Invalid message", fields: fieldErrors(parsed.error) }, 400);
  try {
    const d = parsed.data;
    await query(
      "INSERT INTO contact_messages (name, email, phone, subject, message) VALUES ($1,$2,$3,$4,$5)",
      [d.name, d.email, d.phone ?? "", d.subject, d.message],
    );
    return json({ ok: true }, 201);
  } catch (err) {
    return serverError(err);
  }
}
