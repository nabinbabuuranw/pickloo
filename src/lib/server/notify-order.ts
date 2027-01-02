import {
  logEmailAttempt,
  notifyOwnerNewOrder,
  resendConfigured,
} from "./notifications";
import { loadRecipientsSafe, resolveRecipients, type Recipient } from "./recipients";

/** One payload. Every owner channel reads this and nothing else. */
export type NewOrderNotice = {
  id: string;
  customerName: string;
  phone: string;
  totalPaisa: number;
  district?: string;
  itemsLabel?: string;
  deliveryLabel?: string;
  hasPreorder?: boolean;
  email?: string;
};

export type NotificationChannels = {
  email: boolean;
  telegram: boolean;
  whatsapp: boolean;
};

type Env = Record<string, string | undefined>;
type FetchFn = typeof fetch;

export function telegramConfigured(env: Env = process.env): boolean {
  return Boolean(env.TELEGRAM_BOT_TOKEN?.trim() && env.TELEGRAM_CHAT_ID?.trim());
}

/** Owner + WHATSAPP_EXTRA_NUMBERS (comma/semicolon/space separated), digits-only, deduped. */
export function whatsappRecipients(env: Env = process.env, rows: Recipient[] = []): string[] {
  return resolveRecipients("whatsapp", rows, env);
}

export function whatsappConfigured(env: Env = process.env): boolean {
  return Boolean(
    env.WHATSAPP_TOKEN?.trim() &&
      env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
}

/** Missing env var NAMES per channel (never values) for diagnostics. */
export function missingNotificationVars(channel: "email"|"telegram"|"whatsapp", env: Env = process.env): string[] {
  const need: Record<string,string[]> = {
    email: ["RESEND_API_KEY","ORDER_NOTIFICATION_FROM"], // recipient: DB rows or ORDER_NOTIFICATION_TO fallback
    telegram: ["TELEGRAM_BOT_TOKEN","TELEGRAM_CHAT_ID"],
    whatsapp: ["WHATSAPP_TOKEN","WHATSAPP_PHONE_NUMBER_ID"],
  };
  return need[channel].filter((k)=>!env[k]?.trim() && !(k==="ORDER_NOTIFICATION_TO" && env.ORDER_NOTIFICATION_EMAIL?.trim()));
}

/** Provider error body -> "Label 400 code: message" (truncated, no secrets). */
export async function providerError(label: string, res: Response): Promise<string> {
  let extra = "";
  try {
    const body = await res.clone().json() as any;
    const e = body?.error ?? body;
    const code = e?.code ?? e?.error_code ?? body?.error_code;
    const msg = e?.message ?? e?.description ?? body?.message;
    extra = [code!=null?String(code):"", msg?String(msg):""].filter(Boolean).join(": ");
  } catch { /* non-JSON body: status only */ }
  return `${label} ${res.status}${extra?` ${extra}`:""}`.slice(0,180);
}

/** Booleans only — never a secret, prefix or length. */
export function notificationChannels(env: Env = process.env): NotificationChannels {
  return {
    email: resendConfigured(env),
    telegram: telegramConfigured(env),
    whatsapp: whatsappConfigured(env),
  };
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const clampParam = (s: string) =>
  (s.replace(/\s+/g, " ").trim() || "-").slice(0, 1024);
const totalLabel = (n: NewOrderNotice) =>
  (n.totalPaisa / 100).toLocaleString("en-IN");

export async function sendTelegram(
  notice: NewOrderNotice,
  env: Env = process.env,
  fetchFn: FetchFn = fetch,
): Promise<void> {
  const res = await fetchFn(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN!.trim()}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID!.trim(),
        parse_mode: "HTML",
        disable_web_page_preview: true,
        text: [
          `<b>New ${notice.hasPreorder ? "PRE-ORDER " : ""}order ${esc(notice.id)}</b>`,
          `${esc(notice.customerName)} · ${esc(notice.phone)}`,
          notice.district ? `District: ${esc(notice.district)}` : "",
          notice.itemsLabel ? `Items: ${esc(notice.itemsLabel)}` : "",
          notice.deliveryLabel ? `Delivery: ${esc(notice.deliveryLabel)}` : "",
          `Total: Rs. ${totalLabel(notice)}`,
        ].filter(Boolean).join("\n"),
      }),
    },
  );
  if (!res.ok) throw new Error(await providerError("Telegram", res));
}

export type WhatsAppSendResult = { to: string; ok: boolean; error?: string };

export async function sendWhatsApp(
  notice: NewOrderNotice,
  env: Env = process.env,
  fetchFn: FetchFn = fetch,
  log: NotifyDeps["log"] = logEmailAttempt,
  rows: Recipient[] = [],
): Promise<WhatsAppSendResult[]> {
  const results: WhatsAppSendResult[] = [];
  // Per-recipient: one failure never blocks the rest, no retry (a retry
  // would re-send to recipients who already got it). Log last4 only.
  for (const to of whatsappRecipients(env, rows)) {
    try {
      const res = await fetchFn(
        `https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID!.trim()}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.WHATSAPP_TOKEN!.trim()}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to,
            type: "template",
            template: {
              name: "pickloo_new_order",
              language: { code: "en" },
              components: [{
                type: "body",
                parameters: [
                  notice.id,
                  notice.customerName,
                  notice.phone,
                  notice.itemsLabel ?? "Pickloo jars",
                  totalLabel(notice),
                ].map((text) => ({ type: "text", text: clampParam(text) })),
              }],
            },
          }),
        },
      );
      if (!res.ok) throw new Error(await providerError("WhatsApp", res));
      await log?.("owner-whatsapp", notice.id, "sent", `...${to.slice(-4)}`);
      results.push({ to, ok: true });
    } catch (err) {
      const detail = err instanceof Error ? err.message : "failed";
      await log?.("owner-whatsapp", notice.id, "failed", `...${to.slice(-4)} ${detail.slice(0, 100)}`);
      results.push({ to, ok: false, error: detail });
    }
  }
  return results;
}

type Transport = {
  name: "email" | "telegram" | "whatsapp";
  enabled: (env: Env) => boolean;
  send: (notice: NewOrderNotice, env: Env, fetchFn: FetchFn, rows: Recipient[]) => Promise<void>;
  /** Email wrapper writes in-app rows, so retrying it would duplicate them. */
  retry: boolean;
};

const TRANSPORTS: Transport[] = [
  {
    name: "email",
    // Always run: in-app rows are the durable record even when Resend
    // env is missing (the wrapper logs not-configured honestly).
    enabled: () => true,
    send: async (notice, env, _f, rows) => { await notifyOwnerNewOrder(notice, resolveRecipients("email", rows, env)); },
    retry: false,
  },
  { name: "telegram", enabled: telegramConfigured, send: sendTelegram, retry: true },
  { name: "whatsapp", enabled: whatsappConfigured, send: async (n, e, f, rows) => { await sendWhatsApp(n, e, f, logEmailAttempt, rows); }, retry: false },
];

export type NotifyDeps = {
  env?: Env;
  fetchFn?: FetchFn;
  delayMs?: number;
  log?: (kind: string, ref: string, status: string, detail?: string) => Promise<void>;
  transports?: Transport[];
  recipients?: Recipient[];
};

/**
 * Fan out to every configured channel. One retry (2s) for transports
 * that throw; then log failed and stop. Never throws: a notification
 * failure must never change the order, stock or response.
 */
export async function notifyNewOrder(
  notice: NewOrderNotice,
  deps: NotifyDeps = {},
): Promise<void> {
  const env = deps.env ?? process.env;
  const fetchFn = deps.fetchFn ?? fetch;
  const log = deps.log ?? logEmailAttempt;
  const delayMs = deps.delayMs ?? 2000;
  const rows = deps.recipients ?? await loadRecipientsSafe();
  await Promise.all((deps.transports ?? TRANSPORTS).map(async (t) => {
    if (!t.enabled(env)) {
      await log(`owner-${t.name}`, notice.id, "skipped", `missing ${missingNotificationVars(t.name, env).join(", ")}`);
      return;
    }
    try {
      await t.send(notice, env, fetchFn, rows);
      if (t.name !== "email" && t.name !== "whatsapp") await log(`owner-${t.name}`, notice.id, "sent");
    } catch (first) {
      if (!t.retry) {
        const detail = first instanceof Error ? first.message : "failed";
        await log(`owner-${t.name}`, notice.id, "failed", detail.slice(0, 160));
        return;
      }
      await new Promise((r) => setTimeout(r, delayMs));
      try {
        await t.send(notice, env, fetchFn, rows);
        await log(`owner-${t.name}`, notice.id, "sent", "after retry");
      } catch (err) {
        const detail = err instanceof Error ? err.message : "failed";
        await log(`owner-${t.name}`, notice.id, "failed", detail.slice(0, 120));
      }
      void first;
    }
  }));
}
