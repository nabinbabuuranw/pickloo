import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/ui";
import { ShopBrowser } from "@/components/shop-browser";
import { isSortId } from "@/lib/shop-sort";
import { getCatalogue } from "@/lib/server/catalogue";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Shop",
  description: "Shop Pickloo chicken pickle — 250g, 500g and 1000g jars.",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ wishlist?: string; q?: string; sort?: string; category?: string }>;
}) {
  const params = await searchParams;
  const { products, categories, degraded, correlationId } = await getCatalogue();
  return (
    <PageShell
      title="Shop Pickloo"
      intro="Signature chicken pickle in three jar sizes."
    >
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
    </PageShell>
  );
}
