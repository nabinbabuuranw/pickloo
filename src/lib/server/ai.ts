/**
 * One place that talks to a model. Swapping provider means editing this file,
 * nothing else. Both providers are called with plain fetch, so there is no
 * dependency to add and nothing to break on an upgrade.
 * SUPPORT_AI_API_KEY is server-side only — never NEXT_PUBLIC_, never client.
 * Env is read per call so a key added in Vercel applies without code change
 * and tests can flip configuration.
 */
export type AiMessage = { role: "user" | "assistant"; content: string };

export interface AiResult { text: string; inputChars: number; outputChars: number }

function config() {
  return {
    provider: (process.env.SUPPORT_AI_PROVIDER ?? "gemini").toLowerCase(),
    // gemini-2.0-flash shut down 2026-06-01; 3.5 Flash-Lite is the current
    // budget stable model. Override with SUPPORT_AI_MODEL if that changes.
    model: process.env.SUPPORT_AI_MODEL ?? "gemini-3.5-flash-lite",
    key: process.env.SUPPORT_AI_API_KEY ?? "",
  };
}

export function aiConfigured() { return config().key.length > 0; }

export async function complete(
  system: string, messages: AiMessage[], maxTokens = 220, timeoutMs = 20000,
): Promise<AiResult> {
  const { provider, model, key } = config();
  if (!key) throw new Error("AI not configured");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = provider === "openai"
      ? await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST", signal: controller.signal,
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
          body: JSON.stringify({
            model,
            messages: [{ role: "system", content: system }, ...messages],
            max_tokens: maxTokens, temperature: 0.3,
          }),
        })
      : await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST", signal: controller.signal,
          // Key in header, not URL, so it cannot land in logs.
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: messages.map((m) => ({
              role: m.role === "assistant" ? "model" : "user",
              parts: [{ text: m.content }],
            })),
            generationConfig: {
              // Gemini 3 thinking tokens count toward maxOutputTokens, so
              // add headroom above the reply budget or the visible reply can
              // come back empty/truncated. Minimal thinking keeps this
              // grounded lookup cheap and fast (it is also the model default,
              // pinned here so a model swap cannot silently raise it).
              maxOutputTokens: maxTokens + 512,
              temperature: 0.3,
              thinkingConfig: { thinkingLevel: "minimal" },
            },
          }),
        });
    if (!res.ok) throw new Error(`Provider error ${res.status}`);
    const body = await res.json();
    const text: string = provider === "openai"
      ? (body.choices?.[0]?.message?.content ?? "")
      : (body.candidates?.[0]?.content?.parts
          ?.filter((p: { thought?: boolean }) => !p.thought)
          .map((p: { text?: string }) => p.text ?? "").join("") ?? "");
    return {
      text: text.trim(),
      inputChars: system.length + messages.reduce((n, m) => n + m.content.length, 0),
      outputChars: text.length,
    };
  } finally { clearTimeout(timer); }
}
