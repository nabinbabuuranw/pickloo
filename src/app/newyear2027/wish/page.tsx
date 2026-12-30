import type { Metadata } from "next";
import Link from "next/link";
import { FadeImage } from "@/components/motion/fade-image";
import { Eyebrow, LogoMark } from "@/components/brand";
import { containerClass } from "@/lib/layout";
import { NEW_YEAR } from "@/lib/new-year";
import { SITE } from "@/lib/site";
import { parseWish, wishPageOpen, WISH_PALETTE, type Wish } from "@/lib/wish";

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
  const p = WISH_PALETTE[wish.theme];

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

  // The shared link carries the wish itself, so forwarding keeps the greeting.
  const shareUrl = `${SITE.url}/newyear2027/wish?${wishQuery(wish)}`;
  const shareText = `${wish.to}, a New Year ${NEW_YEAR.label} wish from ${wish.from}: ${shareUrl}`;
  const shareHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const light = wish.theme !== "cream";

  return (
    <main style={{ backgroundColor: p.bg, color: p.ink }}>
      <section className={containerClass("grid items-center gap-10 py-14 lg:grid-cols-12 lg:py-20")}>
        <div className="min-w-0 lg:col-span-7">
          <Eyebrow light={light}>New Year {NEW_YEAR.label} · Inaruwa, Sunsari</Eyebrow>

          <p
            data-wish-step="1"
            className="wish-rise mt-8 text-sm font-bold uppercase tracking-[0.22em]"
            style={{ color: p.accent }}
          >
            Dear {wish.to},
          </p>

          <h1
            data-wish-step="2"
            className="wish-rise mt-3 text-[clamp(2.4rem,11vw,4.5rem)] font-bold leading-[0.95] tracking-tight [overflow-wrap:anywhere]"
          >
            Happy New Year<br />{NEW_YEAR.label}
          </h1>

          <p data-wish-step="3" className="wish-rise mt-6 text-base opacity-80 sm:text-lg">
            A wish from <strong>{wish.from}</strong>
          </p>

          <blockquote
            data-wish-step="3"
            className="wish-rise mt-6 max-w-xl border-l-2 pl-5 text-lg leading-relaxed sm:text-xl"
            style={{ borderColor: p.rule }}
          >
            {wish.message}
          </blockquote>

          <div data-wish-step="4" className="wish-rise mt-9 flex flex-wrap items-center gap-3">
            <Link
              href="/shop"
              className="cine-btn inline-flex min-h-11 items-center rounded-full px-7 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ backgroundColor: p.accent, color: p.bg }}
            >
              Shop the Jars →
            </Link>
            <a
              href={shareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-full border px-7 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ borderColor: p.rule }}
            >
              Share on WhatsApp
            </a>
          </div>

          <p className="mt-8 text-sm opacity-70">
            {SITE.name} · {SITE.location} · Cash on delivery across Nepal
          </p>
        </div>

        <div className="relative lg:col-span-5">
          <div
            className="relative mx-auto aspect-[4/3] max-w-lg overflow-hidden rounded-[2rem] bg-label-black shadow-dialog"
            style={{ boxShadow: `0 0 0 2px ${p.rule}` }}
          >
            <FadeImage
              src="/images/pickloo/hero-three-jars.jpg"
              alt="Three Pickloo chicken pickle jars with maroon cloth covers, twine and wooden spoons"
              fill
              priority
              sizes="(max-width: 1024px) 90vw, 448px"
              className="object-cover"
            />
            <LogoMark className="absolute left-4 top-4 h-14 w-14 ring-2 ring-gold/70" />
          </div>
        </div>
      </section>
    </main>
  );
}
