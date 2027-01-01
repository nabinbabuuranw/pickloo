import { query } from "./db";
import { z } from "zod";
export type RecipientChannel = "email" | "whatsapp";
export type Recipient = { id: number; channel: RecipientChannel; value: string; label: string; enabled: boolean };
/** pg returns BIGSERIAL (int8) as a string. Map it once, here. */
type RecipientRow = { id: string | number; channel: string; value: string; label: string; enabled: boolean };
const COLS = "id, channel, value, label, enabled";
export function toRecipient(row: RecipientRow): Recipient {
  return { id: Number(row.id), channel: row.channel === "email" ? "email" : "whatsapp",
    value: String(row.value), label: String(row.label ?? ""), enabled: Boolean(row.enabled) };
}
export const addRecipientSchema = z.object({
  channel: z.enum(["email", "whatsapp"]),
  value: z.string().min(3).max(120),
  label: z.string().max(80).optional(),
});
/** Ids arrive as numbers from us and as strings when they came from pg. Coerce. */
const id = z.coerce.number().int().positive();
export const patchRecipientSchema = z.union([
  z.object({ id, enabled: z.boolean() }),
  z.object({ id, channel: z.enum(["email", "whatsapp"]), value: z.string().min(3).max(120), label: z.string().max(80).optional() }),
]);
export const recipientIdSchema = z.object({ id });
export function normalizeRecipient(channel: RecipientChannel, value: string): string {
  return channel === "email" ? value.trim().toLowerCase() : value.replace(/\D/g, "");
}
/** WhatsApp: E.164 digits, no "+", no trunk zero, 8 to 15 total. */
export function validRecipient(channel: RecipientChannel, value: string): boolean {
  const v = normalizeRecipient(channel, value);
  return channel === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : /^[1-9]\d{7,14}$/.test(v);
}
/** Table wins: enabled DB rows for the channel; env only when table has none. */
export function resolveRecipients(channel: RecipientChannel, rows: Recipient[], env: Record<string, string | undefined> = process.env): string[] {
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
  const rows = await query<RecipientRow>(`SELECT ${COLS} FROM notification_recipients ORDER BY channel, id`);
  return rows.map(toRecipient);
}
export async function findRecipient(channel: RecipientChannel, value: string): Promise<Recipient | null> {
  const rows = await query<RecipientRow>(
    `SELECT ${COLS} FROM notification_recipients WHERE channel=$1 AND value=$2`,
    [channel, normalizeRecipient(channel, value)]);
  return rows[0] ? toRecipient(rows[0]) : null;
}
export async function loadRecipientsSafe(): Promise<Recipient[]> {
  try { return await listRecipients(); } catch (e) { console.warn("[pickloo] recipients load failed, env fallback", e instanceof Error ? e.message : e); return []; }
}
/** Inserts only. A duplicate is a 409 in the route, never a silent overwrite. */
export async function addRecipient(channel: RecipientChannel, value: string, label: string): Promise<Recipient> {
  const rows = await query<RecipientRow>(
    `INSERT INTO notification_recipients (channel, value, label) VALUES ($1,$2,$3)
     ON CONFLICT (channel, value) DO NOTHING
     RETURNING ${COLS}`,
    [channel, normalizeRecipient(channel, value), label.slice(0, 80)]);
  return toRecipient(rows[0]);
}
export async function setRecipientEnabled(id: number, enabled: boolean): Promise<boolean> {
  const rows = await query("UPDATE notification_recipients SET enabled=$2 WHERE id=$1 RETURNING id", [id, enabled]);
  return rows.length > 0;
}
export async function deleteRecipient(id: number): Promise<boolean> {
  const rows = await query("DELETE FROM notification_recipients WHERE id=$1 RETURNING id", [id]);
  return rows.length > 0;
}

export async function updateRecipientFields(idNum: number, channel: RecipientChannel, value: string, label: string): Promise<Recipient | null> {
  const rows = await query<RecipientRow>(
    `UPDATE notification_recipients SET channel=$2, value=$3, label=$4 WHERE id=$1 RETURNING ${COLS}`,
    [idNum, channel, normalizeRecipient(channel, value), label.slice(0, 80)]);
  return rows[0] ? toRecipient(rows[0]) : null;
}
