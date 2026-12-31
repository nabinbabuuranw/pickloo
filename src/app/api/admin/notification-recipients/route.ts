import { requireAdmin } from "@/lib/server/auth";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import {
  addRecipient, addRecipientSchema, deleteRecipient, findRecipient, listRecipients,
  normalizeRecipient, patchRecipientSchema, setRecipientEnabled, updateRecipientFields, validRecipient,
} from "@/lib/server/recipients";
import { notificationChannels } from "@/lib/server/notify-order";
export const dynamic = "force-dynamic";

async function gate() {
  const guard = guardDb(); if (guard) return { error: guard };
  const g = await requireAdmin();
  if (!g.ok) return { error: json({ error: g.error }, g.status) };
  return { gate: g };
}

export async function GET() {
  const { error } = await gate(); if (error) return error;
  try {
    // Booleans only, never a secret or a prefix. The card copy reads these
    // instead of claiming providers are missing when they are not.
    return json({ recipients: await listRecipients(), channels: notificationChannels() });
  } catch (e) { return serverError(e); }
}

export async function POST(req: Request) {
  const { error, gate: g } = await gate(); if (error) return error;
  const parsed = addRecipientSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Choose a channel and enter a number or email.", field: "value" }, 400);
  const { channel, label } = parsed.data;
  const value = normalizeRecipient(channel, parsed.data.value);
  if (!validRecipient(channel, value))
    return json({
      error: channel === "whatsapp"
        ? "That number does not look right. Pick the country and enter the local number without + or 0."
        : "Enter a valid email address.",
      field: "value",
    }, 400);
  try {
    if (await findRecipient(channel, value))
      return json({ error: "That recipient is already on the list.", field: "value", recipients: await listRecipients() }, 409);
    const r = await addRecipient(channel, value, label ?? "");
    await auditLog(g!.user.email ?? g!.user.userId, "notification-recipient.add", `${r.channel} ...${r.value.slice(-4)}`);
    return json({ recipient: r, recipients: await listRecipients() });
  } catch (e) { return serverError(e); }
}

export async function PATCH(req: Request) {
  const { error, gate: g } = await gate(); if (error) return error;
  const parsed = patchRecipientSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid recipient update" }, 400);
  const body = parsed.data;
  try {
    if ("enabled" in body) {
      if (!await setRecipientEnabled(body.id, body.enabled)) return json({ error: "Recipient not found" }, 404);
      await auditLog(g!.user.email ?? g!.user.userId, "notification-recipient.toggle", `#${body.id} ${body.enabled ? "on" : "off"}`);
      return json({ recipients: await listRecipients() });
    }
    const value = normalizeRecipient(body.channel, body.value);
    if (!validRecipient(body.channel, value))
      return json({ error: body.channel === "whatsapp"
        ? "That number does not look right. Pick the country and enter the local number without + or 0."
        : "Enter a valid email address.", field: "value" }, 400);
    const other = await findRecipient(body.channel, value);
    if (other && other.id !== body.id)
      return json({ error: "That recipient is already on the list.", field: "value", recipients: await listRecipients() }, 409);
    const r = await updateRecipientFields(body.id, body.channel, value, body.label ?? "");
    if (!r) return json({ error: "Recipient not found" }, 404);
    await auditLog(g!.user.email ?? g!.user.userId, "notification-recipient.edit", `#${r.id} ...${r.value.slice(-4)}`);
    return json({ recipient: r, recipients: await listRecipients() });
  } catch (e) {
    if ((e as { code?: string }).code === "23505")
      return json({ error: "That recipient is already on the list.", field: "value" }, 409);
    return serverError(e);
  }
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
