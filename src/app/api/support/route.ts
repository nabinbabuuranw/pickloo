import { z } from "zod";
import { createTicket, listTickets } from "@/lib/server/support";
import { getSessionUser } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const guard = guardDb();
  if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  try {
    return json({ tickets: await listTickets(user.userId) });
  } catch (err) {
    return serverError(err);
  }
}

const ticketSchema = z.object({
  subject: z.string().trim().min(4).max(150),
  category: z.string().trim().min(2).max(60),
  priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
  orderId: z.string().max(64).optional(),
  body: z.string().trim().min(10).max(4000),
});

export async function POST(req: Request) {
  const guard = guardDb();
  if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  const parsed = ticketSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid ticket" }, 400);
  try {
    return json({ ticket: await createTicket(user, parsed.data) }, 201);
  } catch (err) {
    return serverError(err);
  }
}
