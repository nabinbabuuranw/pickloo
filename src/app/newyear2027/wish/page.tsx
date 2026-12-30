import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow } from "@/components/brand";
import { WishExperience } from "@/components/wish-experience";
import { containerClass } from "@/lib/layout";
import { NEW_YEAR } from "@/lib/new-year";
import { SITE } from "@/lib/site";
import { parseWish, wishPageOpen, type Wish } from "@/lib/wish";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Pure function of the query string, so there is nothing to cache. */
export const dynamic = "force-dynamic";

function wishQuery(wish: Wish): string {
  return new URLSearchParams({
    to: wish.to,
    from: wish.from,
    message: wish.message,
    theme: wish.theme,
  }).toString();
}

function ogPath(wish: Wish): string {
  return `/newyear2027/wish/og?${wishQuery(wish)}`;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const wish = parseWish(await searchParams);
  const title = `${wish.from} sent you a New Year wish`;
  const description = `${wish.to}, a New Year ${NEW_YEAR.label} wish from ${wish.from}.`;
  const image = ogPath(wish);
  return {
    title,
    description,
    alternates: { canonical: "/newyear2027/wish" },
    // A personal greeting should never sit in search results.
    robots: { index: false, follow: true },
    openGraph: {
      type: "website",
      siteName: SITE.name,
      locale: "en_NP",
      url: `${SITE.url}/newyear2027/wish`,
      title,
      description,
      images: [
        { url: image, width: 1200, height: 630, alt: `New Year ${NEW_YEAR.label} wish from ${wish.from}` },
      ],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function NewYearWishPage({ searchParams }: PageProps) {
  const wish = parseWish(await searchParams);

  if (!wishPageOpen()) {
    return (
      <main className="bg-charcoal-deep text-white">
        <section className={containerClass("py-24 text-center")}>
          <Eyebrow light>Pickloo</Eyebrow>
          <h1 className="mt-6 text-4xl font-bold sm:text-5xl">This wish has been put away.</h1>
          <p className="mx-auto mt-4 max-w-md opacity-70">
            New Year {NEW_YEAR.label} has passed. The jars are still here.
          </p>
          <Link
            href="/shop"
            className="cine-btn mt-8 inline-flex min-h-11 items-center rounded-full bg-primary-dark px-7 py-3 font-semibold text-white hover:bg-primary-darker"
          >
            Shop the Jars →
          </Link>
        </section>
      </main>
    );
  }

  const shareUrl = `${SITE.url}/newyear2027/wish?${wishQuery(wish)}`;
  return <WishExperience wish={wish} shareUrl={shareUrl} />;
}
