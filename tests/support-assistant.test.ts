import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { redactSupportText } from "@/lib/support-redact";
import { POLICIES } from "@/lib/policies";
import { FAQS } from "@/lib/faqs";
import { SUPPORT_SYSTEM_PROMPT } from "@/lib/server/support-prompt";

const read = (p: string) => readFileSync(p, "utf8");

describe("redaction before provider/gaps", () => {
  it("removes phone, email and card, keeps order id", () => {
    const out = redactSupportText(
      "mero order PKL-123456, phone 9812345678, +977 9716311232, mail a@b.com, card 4111 1111 1111 1111",
    );
    expect(out).toContain("PKL-123456");
    expect(out).not.toContain("9812345678");
    expect(out).not.toContain("9716311232");
    expect(out).not.toContain("a@b.com");
    expect(out).not.toContain("4111");
    expect(out).toContain("[phone]");
    expect(out).toContain("[email]");
    expect(out).toContain("[card]");
  });
  it("plain question untouched", () => {
    expect(redactSupportText("250g ko kati ho?")).toBe("250g ko kati ho?");
  });
});

describe("grounding rule + stale wording fixed", () => {
  it("prompt first rule verbatim-ish, handoff marker, no secrets", () => {
    expect(SUPPORT_SYSTEM_PROMPT).toContain("ONLY from the facts below");
    expect(SUPPORT_SYSTEM_PROMPT).toContain("Never answer those from memory, from the FAQ text");
    expect(SUPPORT_SYSTEM_PROMPT).toContain("[[HANDOFF]]");
    expect(SUPPORT_SYSTEM_PROMPT).toContain("Never ask for a card number");
  });
  it("terms no longer says delivery not in total", () => {
    const terms = JSON.stringify(POLICIES.terms);
    expect(terms).toContain("included in the order total");
    expect(terms).not.toContain("not included in the checkout total");
  });
  it("FAQ delivery answer fee-at-checkout, no area count", () => {
    const faq = FAQS.find((f) => f.question.includes("delivery areas"))!;
    expect(faq.answer).toContain("shown at checkout");
    expect(faq.answer).not.toContain("confirmed by phone after you order, unless");
    expect(faq.answer).not.toMatch(/\b94\b/);
  });
  it("privacy discloses support chat + redaction", () => {
    const privacy = JSON.stringify(POLICIES.privacy);
    expect(privacy).toContain("Support chat");
    expect(privacy).toContain("removed from your message before it is sent");
  });
  it("policy pages read the single source", () => {
    for (const k of ["shipping", "returns", "privacy", "terms"]) {
      expect(read(`src/app/${k}/page.tsx`)).toContain(`buildPolicies(await getSetupValues()).${k}`);
    }
  });
  it("fact sheet fresh, labelled not-a-source, order needs both facts", () => {
    const ctx = read("src/lib/server/support-context.ts");
    expect(ctx).toContain("GROUNDING RULE");
    expect(ctx).toContain("never cached");
    expect(ctx).toContain("Never quote a fee, price or delivery time from this section");
    expect(ctx).toContain("orderRefused");
    expect(ctx).not.toContain("cache(");
  });
  it("order lookup narrow: no email/address/clerk returned", () => {
    const tools = read("src/lib/server/support-tools.ts");
    const lookup = tools.slice(tools.indexOf("lookupOrder"), tools.indexOf("DeliveryFacts"));
    for (const bad of ["email", "address", "clerk", "customerName"]) {
      expect(lookup).not.toContain(`order.${bad}`);
    }
    expect(tools).toContain("stock unknown");
  });
});

describe("chat route caps + disabled fallback", () => {
  const route = read("src/app/api/support/chat/route.ts");
  it("rate limit, session cap, daily budget claimed before provider", () => {
    expect(route).toContain("rateLimit(clientKey(req, \"support-chat\"), 12");
    expect(route).toContain("userTurns > 8");
    expect(route).toContain("ai_usage.requests < $1");
    expect(route.indexOf("INSERT INTO ai_usage")).toBeLessThan(route.indexOf("complete(system"));
  });
  it("no key / provider failure = disabled, redacted messages sent", () => {
    expect(route).toContain("if (!aiConfigured()) return json({ disabled: true");
    expect(route).toContain("redactSupportText(m.content)");
    expect(route).toContain("redactSupportText(lastUser)");
    expect(route).toContain("[[HANDOFF]]");
  });
  it("key server-only, no SDK, header not URL", () => {
    const ai = read("src/lib/server/ai.ts");
    expect(ai).toContain("process.env.SUPPORT_AI_API_KEY");
    expect(ai).not.toContain("process.env.NEXT_PUBLIC_");
    expect(ai).toContain("x-goog-api-key");
    expect(ai).not.toContain("?key=");
    expect(read("src/components/support-chat.tsx")).not.toContain("SUPPORT_AI");
    expect(read(".env.example")).toContain("SUPPORT_AI_API_KEY=\n");
  });
  it("default model is current budget stable, thinking cannot eat the reply", () => {
    const ai = read("src/lib/server/ai.ts");
    // gemini-2.0-flash shut down 2026-06-01 and 503'd every live chat.
    expect(ai).toContain('?? "gemini-3.5-flash-lite"');
    expect(ai).not.toContain('"gemini-2.0-flash"');
    expect(read(".env.example")).toContain("SUPPORT_AI_MODEL=gemini-3.5-flash-lite\n");
    // Thinking tokens count toward maxOutputTokens on Gemini 3: minimal
    // thinking + headroom, temperature/redaction/caps unchanged.
    expect(ai).toContain('thinkingConfig: { thinkingLevel: "minimal" }');
    expect(ai).toContain("maxOutputTokens: maxTokens + 512");
    expect(ai).toContain("temperature: 0.3");
  });
});

describe("widget placement", () => {
  const w = read("src/components/support-chat.tsx");
  it("hidden checkout/admin (not cart), bottom-20, no auto-open", () => {
    for (const r of ["/checkout", "/admin", "/staff"]) expect(w).toContain(`"${r}"`);
    expect(w).not.toContain('"/cart"');
    expect(w).toContain("bottom-20");
    expect(w).not.toContain("setTimeout(() => setOpen(true)");
    expect(w).toContain("useState(false)");
  });
  it("mounted once per layout branch, gaps admin-only", () => {
    expect(read("src/app/layout.tsx").match(/<SupportChat \/>/g)).toHaveLength(1);
    expect(read("src/app/api/admin/support-gaps/route.ts")).toContain("requireAdmin()");
    expect(read("src/app/(clerk)/admin/support/page.tsx")).toContain("AssistantGaps");
  });
  it("db tables additive", () => {
    const db = read("src/lib/server/db.ts");
    expect(db).toContain("CREATE TABLE IF NOT EXISTS ai_usage");
    expect(db).toContain("CREATE TABLE IF NOT EXISTS ai_gaps");
  });
});

describe("support improvements 2026-12-30", () => {
  it("allergen hard stop + delivery-time rule, explicit fact absence", () => {
    expect(SUPPORT_SYSTEM_PROMPT).toContain("safety stop, not a sales moment");
    expect(SUPPORT_SYSTEM_PROMPT).toContain("Never guess from the product name");
    expect(SUPPORT_SYSTEM_PROMPT).toContain("DELIVERY MATCHED line that includes days");
    const ctx = read("src/lib/server/support-context.ts");
    expect(ctx).toContain("DELIVERY TIME:");
    expect(ctx).toContain("not set for any area yet");
  });
  it("starters, retry, typing dots, no reveal, busy hint, sr status", () => {
    const w = read("src/components/support-chat.tsx");
    for (const o of ["250 gm ko kati ho?", "Biratnagar ma delivery charge kati?", "Cash on delivery cha?", "Where is my order?"])
      expect(w).toContain(o);
    expect(w).toContain("body.retry");
    expect(w).toContain("TypingDots");
    expect(w).toContain("typing-dot");
    expect(w).not.toContain("revealText");
    expect(w).toContain("Wait for this reply, then send.");
    expect(w).toContain("Pickloo support is replying");
    expect(read("src/app/globals.css")).toContain("pickloo-typing");
  });
});
