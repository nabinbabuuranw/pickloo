import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PRODUCTS, foodInfoRows, productAlt } from "@/lib/products";
import { isArchivedProduct, resolveCatalogueProduct } from "@/lib/cart-logic";
import { pageMetadata } from "@/lib/seo";
import { getArchivedProductRedirect, getCatalogue } from "@/lib/server/catalogue";
import { getSetupValues } from "@/lib/server/setup";
import { formatNpr } from "@/lib/money";
import { SITE } from "@/lib/site";
import { ProductGallery } from "@/components/product-gallery";
import { MorphLink } from "@/components/motion/morph-link";
import { ScrollReveal, ScrollStagger, ScrollStaggerItem } from "@/components/scroll-reveal";
import { ProductTabs } from "@/components/product-tabs";
import { ProductReviews } from "@/components/product-reviews";
import { RecentlyViewed } from "@/components/recently-viewed";
import { ProductCard } from "@/components/product-card";
import { ProductDetailActions } from "@/components/product-detail-actions";
import { PendingNotice } from "@/components/ui";
import { storefrontStockLabel } from "@/lib/stock";
import { purchaseState } from "@/lib/preorder";
import { Marquee } from "@/components/marquee";
import { containerClass } from "@/lib/layout";
import { MoneyValue } from "@/components/motion/money-value";
import { SizeSnap } from "@/components/size-snap";

// ISR: admin price/name/image edits and archiving reach the page
// within a minute instead of waiting for a redeploy. Known static
// slugs prerender; DB-only slugs render on demand (dynamicParams)
// and then revalidate on the same cadence.
export const revalidate = 60;
export const dynamicParams = true;

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { products, fromDb, degraded } = await getCatalogue();
  const resolved = resolveCatalogueProduct(products, slug, { fromDb, degraded });
  if (resolved.kind !== "found") return { title: "Product not found" };
  const product = resolved.product;
  return pageMetadata({
    title: `${product.name} ${product.weightGrams} gm Chicken Pickle`,
    description: `${product.weightGrams} gm jar of Pickloo chicken achar (चिकन अचार), ${formatNpr(product.pricePaisa)}. Spicy, masala-daar, made in Inaruwa, Sunsari. Cash on delivery.`,
    path: `/products/${product.slug}`,
    images: [
      { url: product.image, alt: productAlt(product) },
      { url: "/images/pickloo/dal-bhat-pairing.jpg", alt: `${product.name} served with dal-bhat` },
    ],
  });
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { products: catalogue, fromDb, degraded, stale } = await getCatalogue();
  // DB product by slug wins. Archived (flagged, or a known jar missing
  // from the authoritative DB catalogue) redirects to the shop rather
  // than resurrecting from the static fallback at a stale price;
  // degraded/no-DB keeps the static fallback page up (banner below);
  // unknown slugs 404.
  const resolved = resolveCatalogueProduct(catalogue, slug, { fromDb, degraded });
  if (resolved.kind === "archived") redirect((await getArchivedProductRedirect(slug)) || "/shop");
  if (resolved.kind !== "found") { const to = await getArchivedProductRedirect(slug); if (to) redirect(to); }
  if (resolved.kind !== "found") notFound();
  const setup = await getSetupValues();
  // Owner setup licence fills in only when the product has none of
  // its own; empty everywhere hides the row (never invented).
  const product = setup.foodLicenceNo && !resolved.product.food?.foodLicence?.trim()
    ? { ...resolved.product,
        food: { ...resolved.product.food, foodLicence: setup.foodLicenceNo } }
    : resolved.product;

  const foodRows = foodInfoRows(product);
  const related = catalogue
    .filter((p) => !isArchivedProduct(p) && p.id !== product.id && p.category === product.category)
    .slice(0, 3);

  // Structured data: real price; availability ONLY when DB stock is set
  // (unknown stock = no availability claim). No ratings until real reviews.
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${product.name} ${product.weightGrams} gm`,
    description: product.description,
    sku: product.sku?.trim() || product.slug,
    mpn: product.slug,
    brand: { "@type": "Brand", name: "PICKLOO" },
    category: "Chicken Pickle",
    image: [product.image, ...(product.gallery ?? []).map((g) => g.src)]
      .filter(Boolean)
      .map((src) => (src.startsWith("http") ? src : `${SITE.url}${src}`)),
    weight: {
      "@type": "QuantitativeValue",
      value: product.weightGrams,
      unitCode: "GRM",
    },
    offers: {
      "@type": "Offer",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": `${SITE.url}/#organization` },
      priceCurrency: "NPR",
      price: (product.pricePaisa / 100).toFixed(2),
      ...(!degraded && product.stock != null
        ? { availability: product.stock > 0
            ? "https://schema.org/InStock"
            : product.allowPreorder
              ? "https://schema.org/PreOrder"
              : "https://schema.org/OutOfStock" }
        : {}),
      url: `${SITE.url}/products/${product.slug}`,
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
      { "@type": "ListItem", position: 2, name: "Shop", item: `${SITE.url}/shop` },
      {
        "@type": "ListItem",
        position: 3,
        name: `${product.name} ${product.weightGrams} gm`,
        item: `${SITE.url}/products/${product.slug}`,
      },
    ],
  };

  return (
    <main data-morph-root className={containerClass("py-10 pb-[calc(9rem+env(safe-area-inset-bottom))] lg:pb-10")}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-charcoal/65">
        <Link href="/" className="hover:text-primary-dark">Home</Link> {" / "}
        <MorphLink slug={product.slug} href="/shop" className="hover:text-primary-dark">Shop</MorphLink> {" / "}
        <Link href="/categories" className="hover:text-primary-dark">Categories</Link> {" / "}
        <span aria-current="page" className="text-charcoal font-medium">{product.name}</span>
      </nav>

      {degraded && (
        <div role="alert" className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">We are having trouble loading live product details right now.</p>
          <p className="mt-1">
            {stale
              ? "Showing the last known details — price and availability are confirmed at checkout. "
              : "Showing saved details — availability is confirmed at checkout. "}
            <Link href={`/products/${product.slug}`} className="font-semibold underline">Retry</Link>
            {" "}or call{" "}
            <a href={SITE.phoneHref} className="font-semibold underline">{SITE.phoneDisplay}</a>.
          </p>
        </div>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        {/* Gallery is the LCP element: never wrapped in a reveal. */}
        <ProductGallery product={product} />

        <ScrollStagger>
          <ScrollStaggerItem>
          <p className="pk-label">Chicken Pickle, made in Nepal</p>
          <h1 className="mt-2 text-4xl sm:text-5xl font-extrabold text-charcoal">
            {product.name} {product.weightGrams} gm Chicken Pickle
          </h1>
          <p className="mt-1 text-charcoal/65">Net weight: {product.weightGrams} gm</p>
          <p className="mt-4">
            <span className="text-3xl font-extrabold text-primary-dark"><MoneyValue paisa={product.pricePaisa} rollKey="product-price" /></span>
          </p>
          {(() => {
            const purchase = purchaseState({
              stock: product.stock ?? null,
              lowStockThreshold: product.lowStockThreshold,
              allowPreorder: product.allowPreorder,
              preorderDispatchDate: product.preorderDispatchDate,
            });
            return purchase.isPreorder ? (
              <p className="mt-2">
                <span className="rounded-full bg-secondary-dark px-3 py-1 text-xs font-bold text-white">
                  {purchase.badge}
                </span>
              </p>
            ) : storefrontStockLabel(product.stock, product.lowStockThreshold) ? (
              <p className="mt-1 text-sm font-bold text-primary-dark">
                {storefrontStockLabel(product.stock, product.lowStockThreshold)}
              </p>
            ) : null;
          })()}
          </ScrollStaggerItem>
          <ScrollStaggerItem>
          <div className="mt-5">
            <p className="text-sm font-semibold" id="size-label">Jar size</p>
            <SizeSnap
              currentId={product.id}
              options={catalogue.filter((p) => !isArchivedProduct(p)).map((p) => ({
                id: p.id,
                slug: p.slug,
                weightGrams: p.weightGrams,
                pricePaisa: p.pricePaisa,
              }))}
            />
            <p className="mt-1.5 text-xs text-charcoal/50">Each size is its own product page.</p>
          </div>
          <p className="mt-4 text-charcoal/75 leading-relaxed">{product.description}</p>

          <dl className="pk-product mt-6 bg-white rounded-2xl border border-line divide-y divide-charcoal/10 text-sm">
            <div className="flex justify-between px-5 py-3">
              <dt className="text-charcoal/65">Net weight</dt>
              <dd className="font-medium">{product.food?.netWeight?.trim() || `${product.weightGrams} gm`}</dd>
            </div>
            {product.stock != null && (
              <div className="flex justify-between px-5 py-3">
                <dt className="text-charcoal/65">Availability</dt>
                <dd className="font-medium">{storefrontStockLabel(product.stock, product.lowStockThreshold) ?? "In stock"}</dd>
              </div>
            )}
            {product.sku?.trim() && (
              <div className="flex justify-between px-5 py-3">
                <dt className="text-charcoal/65">SKU</dt>
                <dd className="font-medium">{product.sku}</dd>
              </div>
            )}
            <div className="flex justify-between px-5 py-3">
              <dt className="text-charcoal/65">Delivery charge</dt>
              <dd className="font-medium text-right">Shown at checkout by district &amp; area · <Link href="/delivery" className="font-semibold text-primary-dark underline">Fees</Link></dd>
            </div>
            {foodRows.filter((r) => r.label !== "Net weight").map((row) => (
              <div key={row.label} className="flex justify-between gap-6 px-5 py-3">
                <dt className="text-charcoal/65 shrink-0">{row.label}</dt>
                <dd className="font-medium text-right">{row.value}</dd>
              </div>
            ))}
          </dl>
          </ScrollStaggerItem>
          <ScrollStaggerItem>
          <div className="pk-buy-panel mt-6">
            <ProductDetailActions product={product} />
          </div>

          <div className="mt-6">
            <PendingNotice>
              Questions about this jar or availability? Call{" "}
              <a href={SITE.phoneHref} className="font-semibold underline">{SITE.phoneDisplay}</a>.
              {setup.supportHours && <> Support hours: {setup.supportHours}.</>}
            </PendingNotice>
          </div>
          </ScrollStaggerItem>
        </ScrollStagger>
      </div>

      <Marquee
        speed={50}
        direction="right"
        gapRem={2.25}
        className="mt-10 rounded-2xl border border-gold/40 bg-primary-dark py-3.5 text-sm font-black uppercase tracking-[0.18em] text-white sm:text-base"
        items={["Made in Nepal", "Small batch", "Cash on delivery", "250 gm", "500 gm", "1000 gm"]}
      />

      <section lang="ne" className="mt-8 rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg font-bold">पिक्लुको चिकन अचार</h2>
        <p className="mt-2 text-sm text-charcoal/75">
          मसालेदार चिकन अचार, इनारुवा–१, सुनसरीमा हातले बनाइएको। २५० ग्राम, ५०० ग्राम र १ किलोको जारमा उपलब्ध।
        </p>
      </section>


      {/* B · One jar, told well — long story, verified facts only */}
      <section className="pk-story mx-auto mt-16 max-w-3xl" aria-labelledby="jar-story-heading">
        <p className="pk-label">One jar, told well</p>
        <h2 id="jar-story-heading" className="mt-3 text-4xl font-bold leading-tight text-charcoal sm:text-5xl">A {product.weightGrams} gm jar from Inaruwa.</h2>
        <div className="mt-6 space-y-5 text-lg leading-relaxed text-charcoal/80">
          <p>Pickloo chicken pickle is made in Inaruwa-1, Sunsari, Nepal — spicy, masala-daar <span lang="ne">चिकन अचार</span> made to add chatkara to dal-bhat, noodles and snacks.</p>
          <p>This jar is {product.weightGrams} gm for {formatNpr(product.pricePaisa)}. Prefer another size? The same signature flavour comes in 250 gm, 500 gm and 1000 gm jars.</p>
          <p>Ordering is simple: add the jar to your cart, check out, and pay cash on delivery. The delivery charge for your district and area is shown at checkout before you confirm.</p>
        </div>
      </section>

      <ScrollReveal><ProductTabs product={product} /></ScrollReveal>

      {/* Reviews */}
      <section className="mt-14" aria-labelledby="product-reviews-heading">
        <h2 id="product-reviews-heading" className="text-2xl font-extrabold text-charcoal">
          Reviews
        </h2>
        <ProductReviews slug={product.slug} />
      </section>

      {/* Related */}
      {related.length > 0 && (
        <section className="mt-14" aria-labelledby="related-heading">
          <h2 id="related-heading" className="text-2xl font-extrabold text-charcoal">
            You May Also Like
          </h2>
          <div className="skeleton-crossfade mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
      <ScrollReveal><RecentlyViewed currentId={product.id} /></ScrollReveal>
    </main>
  );
}
