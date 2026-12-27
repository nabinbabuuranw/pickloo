import { z } from "zod";
import { createGuestTicket, getGuestTicket } from "@/lib/server/support";
import { notifyOwnerNewTicket } from "@/lib/server/notifications";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
import { normaliseNepalMobile } from "@/lib/validation";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(20).optional(),
  subject: z.string().trim().min(4).max(150),
  category: z.string().trim().min(2).max(60).default("Other"),
  orderId: z.string().trim().max(64).optional(),
  body: z.string().trim().min(10).max(4000),
});

/** Open a support ticket without an account (zip-core behaviour). */
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const limit = rateLimit(clientKey(req, "guest-ticket"), 5, 60 * 60 * 1000);
  if (!limit.ok)
    return json({ error: "Too many tickets. Please wait or call us." }, 429);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success)
    return json({ error: "Check the form: name, valid email, subject and a message of 10+ characters." }, 400);
  try {
    const ticket = await createGuestTicket({
      ...parsed.data,
      phone: parsed.data.phone
        ? normaliseNepalMobile(parsed.data.phone) ?? parsed.data.phone : "",
    });
    await notifyOwnerNewTicket({
      id: ticket.id, subject: ticket.subject,
      name: parsed.data.name, email: parsed.data.email,
    }).catch(() => undefined);
    return json({ ticket }, 201);
  } catch (err) { return serverError(err); }
}

/** Check a guest ticket: ?id=TKT-123456&contact=email-or-phone */
export async function GET(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const limit = rateLimit(clientKey(req, "guest-ticket-check"), 20, 60 * 60 * 1000);
  if (!limit.ok) return json({ error: "Too many checks. Please wait." }, 429);
  const url = new URL(req.url);
  const id = url.searchParams.get("id") ?? "";
  const contact = url.searchParams.get("contact") ?? "";
  if (!id || !contact)
    return json({ error: "Give your ticket ID and email or phone." }, 400);
  try {
    const phone = normaliseNepalMobile(contact);
    const ticket = await getGuestTicket(id, phone ?? contact);
    if (!ticket)
      return json({ error: "No ticket matches that ID and email/phone." }, 404);
    return json({ ticket });
  } catch (err) { return serverError(err); }
}
