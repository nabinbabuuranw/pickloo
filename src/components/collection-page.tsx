import Link from "next/link";
import { SITE } from "@/lib/site";
import { PageShell } from "./ui";
import { ShopBrowser } from "./shop-browser";
import { ScrollReveal } from "./scroll-reveal";
import { getCatalogue } from "@/lib/server/catalogue";

/**
 * Honest collection page (Phase 1, catalog controls added Phase 3).
 * Only the existing 3-product demo catalogue is shown — no invented
 * sales counts, ratings or promotions. Filters/sort/layout/load-more
 * come from the shared ShopBrowser.
 */
export async function CollectionPage({
  title,
  intro,
  note,
  path: pathProp,
}: {
  title: string;
  intro: string;
  note: string;
  /** Real route, when the display title no longer matches the URL. */
  path?: string;
}) {
  const { products, categories } = await getCatalogue();
  const path = pathProp ?? `/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
      { "@type": "ListItem", position: 2, name: title, item: `${SITE.url}${path}` },
    ],
  };
  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${p.name} ${p.weightGrams} gm`,
      url: `${SITE.url}/products/${p.slug}`,
    })),
  };
  return (
    <PageShell title={title} intro={intro}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }} />
      <ScrollReveal distance={8}><p className="mb-6 rounded-[1.5rem] border-l-4 border-primary bg-white px-5 py-4 shadow-card text-sm text-charcoal/75" role="note">
        {note}
      </p></ScrollReveal>
      <ShopBrowser products={products} categories={categories} />
      <p className="mt-10 text-sm text-charcoal/70">
        Looking for chicken achar online in Nepal? Browse the full range in our{" "}
        <Link href="/shop" className="font-semibold text-primary-dark underline">achar shop</Link>,
        see <Link href="/categories" className="font-semibold text-primary-dark underline">categories</Link>,{" "}
        <Link href="/offers" className="font-semibold text-primary-dark underline">offers</Link> and{" "}
        <Link href="/new-arrivals" className="font-semibold text-primary-dark underline">current range</Link>.
      </p>
    </PageShell>
  );
}
