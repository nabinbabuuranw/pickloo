import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/", "/admin", "/admin/", "/account", "/account/", "/cart",
        "/checkout", "/payment/", "/login", "/register", "/search",
        "/track-order", "/staff", "/finance", "/inventory", "/delivery-dashboard",
      ],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
