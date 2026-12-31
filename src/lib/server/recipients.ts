import { query } from "./db";
export type RecipientChannel = "email" | "whatsapp";
export type Recipient = { id: number; channel: RecipientChannel; value: string; label: string; enabled: boolean };
type Env = Record<string, string | undefined>;
export function normalizeRecipient(channel: RecipientChannel, value: string): string {
  return channel === "email" ? value.trim().toLowerCase() : value.replace(/\D/g, "");
}
export function validRecipient(channel: RecipientChannel, value: string): boolean {
  const v = normalizeRecipient(channel, value);
  return channel === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : v.length >= 7 && v.length <= 15;
}
/** Table wins: enabled DB rows for the channel; env only when table has none. */
export function resolveRecipients(channel: RecipientChannel, rows: Recipient[], env: Env = process.env): string[] {
  const fromTable = [...new Set(rows.filter((r) => r.channel === channel && r.enabled).map((r) => normalizeRecipient(channel, r.value)).filter(Boolean))];
  if (fromTable.length) return fromTable;
  if (channel === "email") {
    const to = (env.ORDER_NOTIFICATION_TO ?? env.ORDER_NOTIFICATION_EMAIL ?? "").trim().toLowerCase();
    return to ? [to] : [];
  }
  const raw = [env.WHATSAPP_OWNER_NUMBER ?? "", ...(env.WHATSAPP_EXTRA_NUMBERS ?? "").split(/[,;\s]+/)];
  return [...new Set(raw.map((n) => n.replace(/\D/g, "")).filter((n) => n.length >= 7))];
}
export async function listRecipients(): Promise<Recipient[]> {
  const rows = await query("SELECT id, channel, value, label, enabled FROM notification_recipients ORDER BY channel, id");
  return rows as unknown as Recipient[];
}
export async function loadRecipientsSafe(): Promise<Recipient[]> {
  try { return await listRecipients(); } catch { return []; }
}
export async function addRecipient(channel: RecipientChannel, value: string, label: string): Promise<Recipient> {
  const rows = await query(
    "INSERT INTO notification_recipients (channel, value, label) VALUES ($1,$2,$3) ON CONFLICT (channel, value) DO UPDATE SET enabled=true, label=EXCLUDED.label RETURNING id, channel, value, label, enabled",
    [channel, normalizeRecipient(channel, value), label.slice(0, 80)]);
  return rows[0] as unknown as Recipient;
}
export async function updateRecipient(id: number, enabled: boolean): Promise<boolean> {
  const rows = await query("UPDATE notification_recipients SET enabled=$2 WHERE id=$1 RETURNING id", [id, enabled]);
  return rows.length > 0;
}
export async function deleteRecipient(id: number): Promise<boolean> {
  const rows = await query("DELETE FROM notification_recipients WHERE id=$1 RETURNING id", [id]);
  return rows.length > 0;
}
