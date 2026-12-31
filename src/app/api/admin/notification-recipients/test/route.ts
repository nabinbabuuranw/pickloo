import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { listRecipients } from "@/lib/server/recipients";
import { sendWhatsApp, whatsappConfigured } from "@/lib/server/notify-order";
import { notifyOwnerNewOrder, ownerEmailTarget } from "@/lib/server/notifications";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
export const dynamic = "force-dynamic";
const schema = z.object({ id: z.number().int().positive() });
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const limit = rateLimit(clientKey(req, "recipient-test"), 5, 10 * 60 * 1000);
  if (!limit.ok) return json({ error: "Too many test sends — try again later" }, 429);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid recipient" }, 400);
  try {
    const recipient = (await listRecipients()).find((r) => r.id === parsed.data.id);
    if (!recipient) return json({ error: "Recipient not found" }, 404);
    const notice = { id: "TEST", customerName: "Pickloo test", phone: "-", totalPaisa: 0, itemsLabel: "Test notification" };
    if (recipient.channel === "whatsapp") {
      if (!whatsappConfigured()) return json({ ok: false, error: "WhatsApp not configured yet (Meta verification + WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID pending) — nothing sent." });
      await sendWhatsApp(notice, process.env, fetch, undefined, [{ ...recipient, enabled: true }]);
      return json({ ok: true, message: `Test sent to ...${recipient.value.slice(-4)}` });
    }
    const target = ownerEmailTarget();
    if (!target.apiKey || !target.from) return json({ ok: false, error: "Email not configured yet (Resend pending) — nothing sent." });
    const result = await notifyOwnerNewOrder(notice, [recipient.value]);
    return json({ ok: result.email === "sent", message: result.email === "sent" ? "Test email sent" : "Test email failed" });
  } catch (e) { return serverError(e); }
}
