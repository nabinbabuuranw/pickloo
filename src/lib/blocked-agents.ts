/**
 * AI training crawlers and AI answer/search fetchers that may not use
 * this site's content. SINGLE SOURCE OF TRUTH: src/app/robots.ts turns
 * this list into robots.txt rules and src/proxy.ts returns 403 for
 * matching User-Agents at the edge. Edit only here so the two never drift.
 *
 * Deliberately NOT blocked: search engines (Googlebot, Bingbot,
 * PetalBot, Baiduspider, YandexBot, Applebot), social link-preview
 * fetchers (facebookexternalhit, Twitterbot, WhatsApp) and SEO audit
 * tools (SemrushBot, AhrefsBot, MJ12bot) — blocking those would hurt
 * search visibility, link sharing and the owner's own SEO checks.
 * Google-Extended / Applebot-Extended are the AI-training opt-out
 * tokens for Google/Apple and do not affect Search/Siri indexing.
 */
export const BLOCKED_AI_AGENTS = [
  // OpenAI — training, user-triggered fetch, ChatGPT search
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  // Anthropic — training, user-triggered fetch, Claude search
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "anthropic-ai",
  // Common Crawl (feeds many training sets)
  "CCBot",
  // AI-training opt-out tokens (not the search crawlers)
  "Google-Extended",
  "Applebot-Extended",
  // Meta AI training + user-triggered fetch (not facebookexternalhit)
  "Meta-ExternalAgent",
  "Meta-ExternalFetcher",
  // ByteDance / TikTok training crawler
  "Bytespider",
  // Amazon AI training crawler
  "Amazonbot",
  // Cohere
  "cohere-ai",
  "cohere-training-data-crawler",
  // Perplexity — crawler + user-triggered fetch
  "PerplexityBot",
  "Perplexity-User",
  // DuckDuckGo AI answers, Mistral user fetch, You.com
  "DuckAssistBot",
  "MistralAI-User",
  "YouBot",
  // Other known AI training / dataset crawlers
  "Diffbot",
  "ImagesiftBot",
  "Omgilibot",
  "Omgili",
  "Timpibot",
  "AI2Bot",
  "Ai2Bot-Dolma",
  "FriendlyCrawler",
  "Webzio-Extended",
] as const;

const BLOCKED_SUBSTRINGS = BLOCKED_AI_AGENTS.map((a) => a.toLowerCase());

/**
 * Case-insensitive substring match against the User-Agent header.
 * A missing/empty UA is not blocked (health checks, some in-app
 * browsers); this is a deterrent against declared AI crawlers, not
 * a security boundary — a spoofed UA can always get through.
 */
export function isBlockedUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  return BLOCKED_SUBSTRINGS.some((token) => ua.includes(token));
}
