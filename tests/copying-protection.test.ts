import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BLOCKED_AI_AGENTS, isBlockedUserAgent } from "@/lib/blocked-agents";
import robots from "@/app/robots";
import { POLICIES } from "@/lib/policies";

const read = (f: string) => readFileSync(f, "utf8");

describe("blocked AI agents (shared robots + proxy list)", () => {
  it("blocks declared AI training crawlers and answer fetchers", () => {
    for (const ua of [
      "Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)",
      "Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)",
      "OAI-SearchBot/1.0",
      "Mozilla/5.0 (compatible; ClaudeBot/1.0; noreply@muse.dev)",
      "Claude-User/1.0",
      "CCBot/2.0 (https://commoncrawl.org/faq/)",
      "Mozilla/5.0 (compatible; PerplexityBot/1.0)",
      "Bytespider",
      "Meta-ExternalAgent/1.1",
      "Amazonbot/0.1",
      "cohere-ai",
    ]) {
      expect(isBlockedUserAgent(ua), ua).toBe(true);
    }
  });

  it("never blocks search engines, social previews, SEO tools or browsers", () => {
    for (const ua of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      "Mozilla/5.0 (compatible; PetalBot; +https://webmaster.petalsearch.com/site/petalbot)",
      "Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)",
      "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
      "Mozilla/5.0 (compatible; MJ12bot/v1.4.8; http://mj12bot.com/)",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "WhatsApp/2.23.20.0",
      "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36",
      "",
    ]) {
      expect(isBlockedUserAgent(ua), ua).toBe(false);
    }
    expect(isBlockedUserAgent(null)).toBe(false);
    expect(isBlockedUserAgent(undefined)).toBe(false);
  });

  it("robots.txt disallows the AI list at / and keeps the * rules", () => {
    const { rules } = robots();
    const list = Array.isArray(rules) ? rules : [rules];
    const star = list.find((r) => r.userAgent === "*");
    expect(star?.allow).toBe("/");
    expect(star?.disallow).toContain("/api/");
    expect(star?.disallow).toContain("/admin");
    const ai = list.find((r) => Array.isArray(r.userAgent));
    expect(ai?.disallow).toBe("/");
    const agents = ai?.userAgent as string[];
    expect(agents).toEqual([...BLOCKED_AI_AGENTS]);
    for (const kept of ["Googlebot", "Bingbot", "PetalBot", "SemrushBot", "AhrefsBot", "MJ12bot"]) {
      expect(agents).not.toContain(kept);
    }
  });

  it("proxy 403s blocked UAs before Clerk, exempting robots/llms", () => {
    const s = read("src/proxy.ts");
    expect(s).toContain("isBlockedUserAgent");
    expect(s).toContain('"/robots.txt"');
    expect(s).toContain('"/llms.txt"');
    expect(s.indexOf("isBlockedUserAgent(req")).toBeLessThan(s.indexOf("clerkHandler(req"));
    // matcher + admin protection untouched
    expect(s).toContain('"/admin(.*)"');
    expect(s).toContain("(api|trpc)(.*)");
  });
});

describe("llms.txt, terms clause, protected product images", () => {
  it("llms.txt states products, COD, no AI-training licence, contact", () => {
    const s = read("public/llms.txt");
    for (const t of ["250g", "500g", "1000g", "Cash on Delivery", "not licensed for AI training", "+977 9716311232", "iconiquepickloo@gmail.com"]) {
      expect(s).toContain(t);
    }
  });

  it("terms carry the Content and copying clause", () => {
    const section = POLICIES.terms.sections.find((x) => x.heading === "Content and copying");
    expect(section).toBeDefined();
    expect(section?.body.join(" ")).toContain("train AI models");
  });

  it("ProtectedImage is product-only, no sitewide right-click block", () => {
    const comp = read("src/components/protected-image.tsx");
    expect(comp).toContain("draggable={false}");
    expect(comp).toContain("pointer-events-none");
    expect(comp).toContain("onContextMenu");
    for (const f of ["product-card", "product-gallery", "quick-view"]) {
      expect(read(`src/components/${f}.tsx`)).toContain("ProtectedImage");
    }
    // No global handlers: layout/globals must not block context menu or selection.
    expect(read("src/app/layout.tsx")).not.toContain("onContextMenu");
    expect(read("src/app/globals.css")).not.toMatch(/user-select:\s*none/);
  });

  it("watermark script targets only the product photos, backup outside public", () => {
    const s = read("scripts/watermark.mjs");
    for (const f of ["product-250g.jpg", "product-500g.jpg", "product-1000g.jpg", "jar-250g.jpg"]) {
      expect(s).toContain(f);
    }
    expect(s).not.toContain("logo-pickloo");
    expect(s).not.toContain("hero-three-jars");
    expect(s).toContain("pickloo-originals-backup");
    expect(s).toContain("0.28");
  });
});
