import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PRODUCTS, foodInfoRows, getProductBySlug, productAlt } from "@/lib/products";
import { pageMetadata } from "@/lib/seo";
import { getCatalogue } from "@/lib/server/catalogue";
import { formatNpr } from "@/lib/money";
import { SITE } from "@/lib/site";
import { ProductGallery } from "@/components/product-gallery";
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

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { products } = await getCatalogue();
  const product = products.find((p) => p.slug === slug) ?? getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  return pageMetadata({
    title: `${product.name} ${product.weightGrams}g Chicken Pickle`,
    description: `${product.weightGrams}g jar of Pickloo chicken achar (चिकन अचार), ${formatNpr(product.pricePaisa)}. Spicy, masala-daar, made in Inaruwa, Sunsari. Cash on delivery.`,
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
  const { products: catalogue, degraded, stale } = await getCatalogue();
  const product = catalogue.find((p) => p.slug === slug) ?? getProductBySlug(slug);
  if (!product) notFound();

  const foodRows = foodInfoRows(product);
  const related = catalogue
    .filter((p) => p.id !== product.id && p.category === product.category)
    .slice(0, 3);

  // Structured data: real price; availability ONLY when DB stock is set
  // (unknown stock = no availability claim). No ratings until real reviews.
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${product.name} ${product.weightGrams}g`,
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
        name: `${product.name} ${product.weightGrams}g`,
        item: `${SITE.url}/products/${product.slug}`,
      },
    ],
  };

  return (
    <main className={containerClass("py-10 pb-[calc(9rem+env(safe-area-inset-bottom))] lg:pb-10")}>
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
        <Link href="/shop" className="hover:text-primary-dark">Shop</Link> {" / "}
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
          <p className="text-sm font-semibold text-charcoal-deep">Chicken Pickle · Made in Nepal</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold text-charcoal">
            {product.name} {product.weightGrams}g Chicken Pickle
          </h1>
          <p className="mt-1 text-charcoal/65">Net weight: {product.weightGrams}g</p>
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
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="size-label">
              {catalogue.map((p) =>
                p.id === product.id ? (
                  <span
                    key={p.id}
                    aria-current="true"
                    className="rounded-full bg-charcoal text-white px-5 py-2.5 text-sm font-semibold border border-charcoal"
                  >
                    {p.weightGrams}g · {formatNpr(p.pricePaisa)}
                  </span>
                ) : (
                  <Link
                    key={p.id}
                    href={`/products/${p.slug}`}
                    className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold border border-charcoal/20 hover:border-primary-dark hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-primary-dark"
                  >
                    {p.weightGrams}g · {formatNpr(p.pricePaisa)}
                  </Link>
                ),
              )}
            </div>
            <p className="mt-1.5 text-xs text-charcoal/50">Each size is its own product page.</p>
          </div>
          <p className="mt-4 text-charcoal/75 leading-relaxed">{product.description}</p>

          <dl className="mt-6 bg-white rounded-2xl border border-line divide-y divide-charcoal/10 text-sm">
            <div className="flex justify-between px-5 py-3">
              <dt className="text-charcoal/65">Net weight</dt>
              <dd className="font-medium">{product.food?.netWeight?.trim() || `${product.weightGrams}g`}</dd>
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
          <div className="mt-6">
            <ProductDetailActions product={product} />
          </div>

          <div className="mt-6">
            <PendingNotice>
              Questions about this jar or availability? Call{" "}
              <a href={SITE.phoneHref} className="font-semibold underline">{SITE.phoneDisplay}</a>.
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
        items={["Made in Nepal", "Small batch", "Cash on delivery", "250g", "500g", "1000g"]}
      />

      <section lang="ne" className="mt-8 rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg font-bold">पिक्लुको चिकन अचार</h2>
        <p className="mt-2 text-sm text-charcoal/75">
          मसालेदार चिकन अचार, इनारुवा–१, सुनसरीमा हातले बनाइएको। २५० ग्राम, ५०० ग्राम र १ किलोको जारमा उपलब्ध।
        </p>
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
              <ProductCard key={p.id} product={p} sharedImageTransition />
            ))}
          </div>
        </section>
      )}
      <ScrollReveal><RecentlyViewed currentId={product.id} /></ScrollReveal>
    </main>
  );
}
