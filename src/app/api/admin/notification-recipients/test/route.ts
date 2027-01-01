import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { listRecipients, recipientIdSchema } from "@/lib/server/recipients";
import { missingNotificationVars, sendWhatsApp, whatsappConfigured } from "@/lib/server/notify-order";
import { logEmailAttempt } from "@/lib/server/notifications";
import { notifyOwnerNewOrder, ownerEmailTarget } from "@/lib/server/notifications";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const limit = rateLimit(clientKey(req, "recipient-test"), 5, 10 * 60 * 1000);
  if (!limit.ok) return json({ error: "Too many test sends — try again later" }, 429);
  const parsed = recipientIdSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid recipient" }, 400);
  try {
    const recipient = (await listRecipients()).find((r) => r.id === parsed.data.id);
    if (!recipient) return json({ error: "Recipient not found" }, 404);
    const notice = { id: "TEST", customerName: "Pickloo test", phone: "-", totalPaisa: 0, itemsLabel: "Test notification" };
    if (recipient.channel === "whatsapp") {
      if (!whatsappConfigured()) {
        const detail = `missing ${missingNotificationVars("whatsapp").join(", ")}`;
        await logEmailAttempt("owner-whatsapp", "TEST", "skipped", detail);
        return json({ ok: false, state: "not-configured", detail, error: `WhatsApp not configured (${detail}). Nothing was sent.` }, 400);
      }
      const results = await sendWhatsApp(notice, process.env, fetch, undefined, [{ ...recipient, enabled: true }]);
      const mine = results.find((r) => r.to === recipient.value);
      if (!mine?.ok)
        return json({ ok: false, state: "failed", detail: mine?.error ?? "no send result", error: `WhatsApp did not accept it (${mine?.error ?? "no send result"}). Check that the pickloo_new_order template is approved and that this number is on WhatsApp.` }, 400);
      return json({ ok: true, state: "sent", detail: `...${recipient.value.slice(-4)}`, message: `Test sent to ...${recipient.value.slice(-4)}` });
    }
    const target = ownerEmailTarget();
    if (!target.apiKey || !target.from) {
      const detail = `missing ${missingNotificationVars("email").join(", ")}`;
      await logEmailAttempt("owner-order", "TEST", "skipped", detail);
      return json({ ok: false, state: "not-configured", detail, error: `Email not configured (${detail}) — nothing sent.` }, 400);
    }
    const result = await notifyOwnerNewOrder(notice, [recipient.value]);
    if (result.email !== "sent") return json({ ok: false, state: result.email === "not-configured" ? "not-configured" : "failed", detail: result.email, error: "Test email failed — provider did not accept it. See notification attempts log." }, 400);
    return json({ ok: true, state: "sent", detail: recipient.value.replace(/^[^@]+/, "***"), message: "Test email sent" });
  } catch (e) { return serverError(e); }
}
