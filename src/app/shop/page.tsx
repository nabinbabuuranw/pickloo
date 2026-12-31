import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo";
import { SkeletonProductGrid } from "@/components/skeleton";
import Link from "next/link";
import { PageShell } from "@/components/ui";
import { ShopBrowser } from "@/components/shop-browser";
import { isSortId } from "@/lib/shop-sort";
import { getCatalogue } from "@/lib/server/catalogue";
import { SITE } from "@/lib/site";
import { Marquee } from "@/components/marquee";

export const metadata = pageMetadata({
  title: "Buy Chicken Pickle Online",
  description:
    "Three jar sizes of Pickloo chicken pickle: 250 gm Rs 475, 500 gm Rs 950, 1000 gm Rs 1,800. Made in Inaruwa-1, Sunsari.",
  path: "/shop",
  image: "/images/pickloo/size-lineup.jpg",
});

type ShopSearchParams = Promise<{ wishlist?: string; q?: string; sort?: string; category?: string }>;

export default function ShopPage({ searchParams }: { searchParams: ShopSearchParams }) {
  return (
    <PageShell
      title="Shop Pickloo"
      intro="Chicken achar online in Nepal — mangsher achar in three jar sizes, cash on delivery."
    >
      <Marquee
        speed={50}
        gapRem={2.25}
        className="pk-band mb-8 rounded-2xl border border-gold/40 py-3.5 text-sm font-black uppercase tracking-[0.18em] text-white sm:text-base"
        items={["250 gm", "500 gm", "1000 gm", "Small batch", "Cash on delivery", "Inaruwa-1, Sunsari"]}
      />
      <Suspense fallback={<SkeletonProductGrid count={6} />}>
        <ShopContent searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function ShopContent({ searchParams }: { searchParams: ShopSearchParams }) {
  const params = await searchParams;
  const { products, categories, degraded, correlationId } = await getCatalogue();
  return (
    <>
      {degraded && (
        <div role="alert" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">We&apos;re having trouble loading products right now.</p>
          <p className="mt-1">
            Showing our jar range below — prices and stock may not be live.
            Please retry, or order by phone{" "}
            <a className="font-semibold underline" href={SITE.phoneHref}>{SITE.phoneDisplay}</a>{" "}
            , WhatsApp{" "}
            <a className="font-semibold underline" href={SITE.whatsappHref} target="_blank" rel="noreferrer">{SITE.phoneDisplay}</a>{" "}
            or email{" "}
            <a className="font-semibold underline" href={`mailto:${SITE.email}`}>{SITE.email}</a>.
            {correlationId ? <span className="block text-xs opacity-70">Ref: {correlationId}</span> : null}
          </p>
          <Link href="/shop" className="mt-3 inline-block rounded-full bg-primary-dark px-4 py-2 font-semibold text-white">
            Retry
          </Link>
        </div>
      )}
      <ShopBrowser wishlistOnly={params.wishlist === "1"} initialQuery={params.q ?? ""}
        initialSort={isSortId(params.sort) ? params.sort : "featured"}
        initialCategory={categories.some((c) => c.slug === params.category) ? params.category! : "all"}
        key={`${params.q ?? ""}|${params.sort ?? ""}|${params.category ?? ""}`}
        products={products} categories={categories} />
    </>
  );
}
