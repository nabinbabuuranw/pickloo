import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { addRecipient, deleteRecipient, listRecipients, updateRecipient, validRecipient } from "@/lib/server/recipients";
export const dynamic = "force-dynamic";
async function gate() {
  const guard = guardDb(); if (guard) return { error: guard };
  const g = await requireAdmin();
  if (!g.ok) return { error: json({ error: g.error }, g.status) };
  return { gate: g };
}
export async function GET() {
  const { error } = await gate(); if (error) return error;
  try { return json({ recipients: await listRecipients() }); } catch (e) { return serverError(e); }
}
const addSchema = z.object({ channel: z.enum(["email", "whatsapp"]), value: z.string().min(3).max(120), label: z.string().max(80).optional() });
export async function POST(req: Request) {
  const { error, gate: g } = await gate(); if (error) return error;
  const parsed = addSchema.safeParse(await readJson(req));
  if (!parsed.success || !validRecipient(parsed.data.channel, parsed.data.value))
    return json({ error: "Enter a valid email or WhatsApp number with country code" }, 400);
  try {
    const r = await addRecipient(parsed.data.channel, parsed.data.value, parsed.data.label ?? "");
    await auditLog(g!.user.email ?? g!.user.userId, "notification-recipient.add", `${r.channel} ...${r.value.slice(-4)}`);
    return json({ recipient: r, recipients: await listRecipients() });
  } catch (e) { return serverError(e); }
}
const patchSchema = z.object({ id: z.number().int().positive(), enabled: z.boolean() });
export async function PATCH(req: Request) {
  const { error, gate: g } = await gate(); if (error) return error;
  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid recipient update" }, 400);
  try {
    if (!await updateRecipient(parsed.data.id, parsed.data.enabled)) return json({ error: "Recipient not found" }, 404);
    await auditLog(g!.user.email ?? g!.user.userId, "notification-recipient.toggle", `#${parsed.data.id} ${parsed.data.enabled ? "on" : "off"}`);
    return json({ recipients: await listRecipients() });
  } catch (e) { return serverError(e); }
}
export async function DELETE(req: Request) {
  const { error, gate: g } = await gate(); if (error) return error;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return json({ error: "Invalid recipient id" }, 400);
  try {
    if (!await deleteRecipient(id)) return json({ error: "Recipient not found" }, 404);
    await auditLog(g!.user.email ?? g!.user.userId, "notification-recipient.delete", `#${id}`);
    return json({ recipients: await listRecipients() });
  } catch (e) { return serverError(e); }
}
