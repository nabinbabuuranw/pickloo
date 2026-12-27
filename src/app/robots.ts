import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/cart", "/checkout", "/payment/", "/login", "/register", "/account/", "/admin/"],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
