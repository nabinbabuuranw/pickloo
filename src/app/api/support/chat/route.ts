import { z } from "zod";
import { query } from "@/lib/server/db";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { aiConfigured, complete } from "@/lib/server/ai";
import { SUPPORT_SYSTEM_PROMPT } from "@/lib/server/support-prompt";
import { buildSupportFacts } from "@/lib/server/support-context";
import { redactSupportText } from "@/lib/support-redact";
export const dynamic = "force-dynamic";

const schema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(600),
  })).min(1).max(14),
});

export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  // 12 messages per IP per 10 minutes, on top of the per-session cap below.
  const limit = rateLimit(clientKey(req, "support-chat"), 12, 10 * 60 * 1000);
  if (!limit.ok) return json({ disabled: false, reply: null, retry: true }, 429);
  // No key = widget honestly off; never invent one.
  if (!aiConfigured()) return json({ disabled: true, reply: null }, 503);

  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid request" }, 400);
  const messages = parsed.data.messages;
  const userTurns = messages.filter((m) => m.role === "user").length;
  // A session is capped at 8 customer messages. Start a new chat after that.
  if (userTurns > 8) return json({ disabled: false, reply: null, capped: true }, 429);

  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  // Daily budget, claimed atomically before any provider call. Zero rows back
  // means the ceiling is reached and the widget must fall back to the phone number.
  const cap = Number(process.env.SUPPORT_AI_DAILY_REQUESTS ?? 300);
  try {
    const claimed = await query(
      `INSERT INTO ai_usage (day, requests) VALUES (CURRENT_DATE, 1)
       ON CONFLICT (day) DO UPDATE SET requests = ai_usage.requests + 1
         WHERE ai_usage.requests < $1
       RETURNING requests`, [cap]);
    if (claimed.length === 0) return json({ disabled: true, reply: null }, 429);

    // Facts are built from the raw message (the lookup needs the real phone),
    // but only the redacted text goes to the provider.
    const facts = await buildSupportFacts(lastUser);
    const system = `${SUPPORT_SYSTEM_PROMPT}\n\nFACTS BUILT FOR THIS MESSAGE:\n${facts.text}`;
    const safeMessages = messages.map((m) => ({ role: m.role, content: redactSupportText(m.content) }));

    const result = await complete(system, safeMessages);
    let reply = result.text;
    const handoff = reply.includes("[[HANDOFF]]");
    reply = reply.replace(/\[\[HANDOFF\]\]/g, "").trim();
    if (!reply) throw new Error("Empty reply");

    await query(
      "UPDATE ai_usage SET input_chars = input_chars + $1, output_chars = output_chars + $2 WHERE day = CURRENT_DATE",
      [result.inputChars, result.outputChars]).catch(() => {});

    if (handoff) {
      await query("INSERT INTO ai_gaps (question, reason) VALUES ($1, $2)",
        [redactSupportText(lastUser).slice(0, 500), "handoff"]).catch(() => {});
    }
    return json({ disabled: false, reply, handoff });
  } catch (err) {
    // A provider failure must never leave the customer staring at a spinner.
    if (err instanceof Error && /Provider error|AI not configured|Empty reply|AbortError|aborted/i.test(err.message))
      return json({ disabled: true, reply: null }, 503);
    return serverError(err);
  }
}
