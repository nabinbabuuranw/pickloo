import type { Metadata } from "next";
import { SITE } from "@/lib/site";

/** Per-page metadata: own canonical, OG and Twitter card per page. */
export function pageMetadata(input: {
  title: string;
  description: string;
  path: string;
  image?: string;
  images?: { url: string; alt: string }[];
  noIndex?: boolean;
}): Metadata {
  const images =
    input.images ??
    [{ url: input.image ?? SITE.ogImage, alt: input.title }];
  const url = `${SITE.url}${input.path === "/" ? "" : input.path}`;
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: input.path },
    openGraph: {
      type: "website",
      siteName: "PICKLOO",
      locale: "en_NP",
      title: input.title,
      description: input.description,
      url,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: images.map((i) => i.url),
    },
    ...(input.noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}
