import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  notificationChannels, notifyNewOrder, sendTelegram, sendWhatsApp, whatsappRecipients,
} from "@/lib/server/notify-order";

const notice = {
  id: "PKL-123456", customerName: "A <b>B</b>", phone: "98XXXXXXXX",
  totalPaisa: 95000, district: "Sunsari", itemsLabel: "2 × Jar 250g",
};

describe("order notification channels", () => {
  it("reports configured booleans only", () => {
    expect(notificationChannels({})).toEqual({ email: false, telegram: false, whatsapp: false });
    expect(notificationChannels({
      TELEGRAM_BOT_TOKEN: "x", TELEGRAM_CHAT_ID: "1",
      WHATSAPP_TOKEN: "x", WHATSAPP_PHONE_NUMBER_ID: "2", WHATSAPP_OWNER_NUMBER: "9779",
    })).toEqual({ email: false, telegram: true, whatsapp: true });
  });

  it("telegram escapes HTML and posts to bot API", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 200 }));
    await sendTelegram(notice, { TELEGRAM_BOT_TOKEN: "tok", TELEGRAM_CHAT_ID: "42" }, fetchFn as never);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/bottok/sendMessage");
    const body = JSON.parse(String(init.body));
    expect(body.chat_id).toBe("42");
    expect(body.text).toContain("A &lt;b&gt;B&lt;/b&gt;");
    expect(body.text).toContain("Rs. 950");
  });

  it("whatsapp sends clamped template params, digits-only number", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 200 }));
    await sendWhatsApp({ ...notice, itemsLabel: "a\nb" },
      { WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "9", WHATSAPP_OWNER_NUMBER: "+977 981-2345" },
      fetchFn as never);
    const body = JSON.parse(String((fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(body.to).toBe("9779812345");
    expect(body.template.name).toBe("pickloo_new_order");
    expect(body.template.components[0].parameters).toHaveLength(5);
    expect(body.template.components[0].parameters[3].text).toBe("a b");
  });

  it("retries once then logs failed, never throws", async () => {
    const fetchFn = vi.fn(async () => new Response("no", { status: 500 }));
    const log = vi.fn(async () => {});
    await notifyNewOrder(notice, {
      env: { TELEGRAM_BOT_TOKEN: "tok", TELEGRAM_CHAT_ID: "42" },
      fetchFn: fetchFn as never, delayMs: 1, log,
      transports: undefined,
    });
    // email transport hits DB-less notify (caught) + telegram twice
    expect(fetchFn.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(log).toHaveBeenCalledWith("owner-telegram", notice.id, "failed", "Telegram 500");
  });

  it("whatsapp extra numbers fan out, dedupe, failure isolated, last4 log", async () => {
    expect(whatsappRecipients({ WHATSAPP_OWNER_NUMBER: "+977 9812345678", WHATSAPP_EXTRA_NUMBERS: "48459080527, +9779812345678; " }))
      .toEqual(["9779812345678", "48459080527"]);
    expect(whatsappRecipients({})).toEqual([]);
    expect(whatsappRecipients({ WHATSAPP_EXTRA_NUMBERS: " , ; " })).toEqual([]);
    let n = 0;
    const fetchFn = vi.fn(async () => (++n === 1 ? new Response("no", { status: 500 }) : new Response("{}", { status: 200 })));
    const log = vi.fn(async () => {});
    await sendWhatsApp(notice, { WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "9", WHATSAPP_OWNER_NUMBER: "9779812345678", WHATSAPP_EXTRA_NUMBERS: "48459080527" }, fetchFn as never, log);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledWith("owner-whatsapp", notice.id, "failed", "...5678 WhatsApp 500");
    expect(log).toHaveBeenCalledWith("owner-whatsapp", notice.id, "sent", "...0527");
    expect(JSON.stringify(log.mock.calls)).not.toContain("48459080527");
  });

  it("returns a per-recipient result so a test send cannot claim success", async () => {
    const env = { WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "9", WHATSAPP_OWNER_NUMBER: "9779812345678" };
    const ok = await sendWhatsApp(notice, env, vi.fn(async () => new Response("{}", { status: 200 })) as never, vi.fn());
    expect(ok).toEqual([{ to: "9779812345678", ok: true }]);
    const bad = await sendWhatsApp(notice, env, vi.fn(async () => new Response("no", { status: 400 })) as never, vi.fn());
    expect(bad).toEqual([{ to: "9779812345678", ok: false, error: "WhatsApp 400" }]);
  });

  it("order path uses after() and keeps checkout email optional", () => {
    const orders = readFileSync("src/lib/server/orders.ts", "utf8");
    expect(orders).toContain("after(notifyAll)");
    expect(orders).toContain("notifyCustomerOrderConfirmation");
    const validation = readFileSync("src/lib/validation.ts", "utf8");
    expect(validation).toMatch(/email: z\.union/);
    const env = readFileSync(".env.example", "utf8");
    for (const n of ["ORDER_NOTIFICATION_TO", "TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID",
      "WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_OWNER_NUMBER", "WHATSAPP_EXTRA_NUMBERS"])
      expect(env).toContain(`${n}=`);
  });
});
