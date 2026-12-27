import { z } from "zod";
import { getSessionUser } from "@/lib/server/auth";
import { listNotifications, markNotificationsRead } from "@/lib/server/notifications";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  try { return json({ notifications: await listNotifications(user) }); }
  catch (err) { return serverError(err); }
}
const schema = z.object({ id: z.number().int().positive().optional() });
export async function PATCH(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid request" }, 400);
  try {
    await markNotificationsRead(user, parsed.data.id);
    return json({ ok: true });
  } catch (err) { return serverError(err); }
}
