import type { MetadataRoute } from "next";
import { getCatalogue } from "@/lib/server/catalogue";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

const STATIC_ROUTES: { path: string; priority: number }[] = [
  { path: "", priority: 1 },
  { path: "/shop", priority: 0.9 },
  { path: "/categories", priority: 0.7 },
  { path: "/best-sellers", priority: 0.7 },
  { path: "/new-arrivals", priority: 0.7 },
  { path: "/offers", priority: 0.8 },
  { path: "/about", priority: 0.6 },
  { path: "/faq", priority: 0.6 },
  { path: "/contact", priority: 0.5 },
  { path: "/shipping", priority: 0.5 },
  { path: "/delivery", priority: 0.5 },
  { path: "/returns", priority: 0.4 },
  { path: "/privacy", priority: 0.2 },
  { path: "/terms", priority: 0.2 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products } = await getCatalogue();
  const now = new Date();
  return [
    ...STATIC_ROUTES.map((r) => ({
      url: `${SITE.url}${r.path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: r.priority,
    })),
    ...products.map((p) => ({
      url: `${SITE.url}/products/${p.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
  ];
}
