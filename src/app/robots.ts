import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { BLOCKED_AI_AGENTS } from "@/lib/blocked-agents";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/", "/admin", "/admin/", "/account", "/account/", "/cart",
          "/checkout", "/payment/", "/login", "/register", "/search",
          "/track-order", "/staff", "/finance", "/inventory", "/delivery-dashboard",
        ],
      },
      {
        // AI training crawlers + AI answer fetchers: no use of this
        // site's content at all. List lives in src/lib/blocked-agents.ts
        // and is shared with the edge 403 check in src/proxy.ts.
        // Search engines (Googlebot, Bingbot, PetalBot) and SEO tools
        // (SemrushBot, AhrefsBot, MJ12bot) are intentionally not listed.
        userAgent: [...BLOCKED_AI_AGENTS],
        disallow: "/",
      },
    ],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
