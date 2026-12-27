import { z } from "zod";
import { replyTicket } from "@/lib/server/support";
import { getSessionUser } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const replySchema = z.object({ body: z.string().trim().min(2).max(4000) });

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  const parsed = replySchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid reply" }, 400);
  try {
    const { id } = await params;
    const ticket = await replyTicket(user, id, parsed.data.body);
    if (!ticket) return json({ error: "Ticket not found." }, 404);
    return json({ ticket });
  } catch (err) {
    return serverError(err);
  }
}
