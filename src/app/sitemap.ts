import type { MetadataRoute } from "next";
import { PRODUCTS } from "@/lib/products";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    "",
    "/shop",
    "/categories",
    "/best-sellers",
    "/new-arrivals",
    "/offers",
    "/about",
    "/contact",
    "/faq",
    "/track-order",
    "/shipping",
    "/delivery",
    "/returns",
    "/privacy",
    "/terms",
  ];
  return [
    ...staticRoutes.map((route) => ({
      url: `${SITE.url}${route}`,
      changeFrequency: "weekly" as const,
      priority: route === "" ? 1 : 0.7,
    })),
    ...PRODUCTS.map((product) => ({
      url: `${SITE.url}/products/${product.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
  ];
}
