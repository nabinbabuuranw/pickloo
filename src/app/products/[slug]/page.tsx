import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PRODUCTS, foodInfoRows, getProductBySlug } from "@/lib/products";
import { getCatalogue } from "@/lib/server/catalogue";
import { formatNpr } from "@/lib/money";
import { SITE } from "@/lib/site";
import { ProductGallery } from "@/components/product-gallery";
import { ProductTabs } from "@/components/product-tabs";
import { ProductReviews } from "@/components/product-reviews";
import { RecentlyViewed } from "@/components/recently-viewed";
import { ProductCard } from "@/components/product-card";
import { ProductDetailActions } from "@/components/product-detail-actions";
import { PendingNotice } from "@/components/ui";
import { storefrontStockLabel } from "@/lib/stock";

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  return {
    title: `${product.name} ${product.weightGrams}g`,
    description: product.description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: `${product.name} ${product.weightGrams}g | PICKLOO`,
      description: product.description,
      url: `${SITE.url}/products/${product.slug}`,
      images: [{ url: product.image, alt: product.imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} ${product.weightGrams}g | PICKLOO`,
      description: product.description,
      images: [product.image],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { products: catalogue } = await getCatalogue();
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
    brand: { "@type": "Brand", name: "PICKLOO" },
    category: "Chicken Pickle",
    image: `${SITE.url}${product.image}`,
    offers: {
      "@type": "Offer",
      priceCurrency: "NPR",
      price: (product.pricePaisa / 100).toFixed(2),
      ...(product.stock != null
        ? { availability: product.stock > 0
            ? "https://schema.org/InStock"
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
    <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10 pb-28 lg:pb-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-charcoal/60">
        <Link href="/" className="hover:text-primary-dark">Home</Link> {" / "}
        <Link href="/shop" className="hover:text-primary-dark">Shop</Link> {" / "}
        <span aria-current="page" className="text-charcoal font-medium">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <ProductGallery product={product} />

        <div>
          <p className="text-sm font-semibold text-charcoal-deep">Chicken Pickle · Made in Nepal</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold text-charcoal">
            {product.name}
          </h1>
          <p className="mt-1 text-charcoal/60">Net weight: {product.weightGrams}g</p>
          <p className="mt-4">
            <span className="text-3xl font-extrabold text-primary-dark">{formatNpr(product.pricePaisa)}</span>
          </p>
          {storefrontStockLabel(product.stock, product.lowStockThreshold) && (
            <p className="mt-1 text-sm font-bold text-primary-dark">
              {storefrontStockLabel(product.stock, product.lowStockThreshold)}
            </p>
          )}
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
              <dt className="text-charcoal/60">Net weight</dt>
              <dd className="font-medium">{product.food?.netWeight?.trim() || `${product.weightGrams}g`}</dd>
            </div>
            {product.stock != null && (
              <div className="flex justify-between px-5 py-3">
                <dt className="text-charcoal/60">Availability</dt>
                <dd className="font-medium">{storefrontStockLabel(product.stock, product.lowStockThreshold) ?? "In stock"}</dd>
              </div>
            )}
            {product.sku?.trim() && (
              <div className="flex justify-between px-5 py-3">
                <dt className="text-charcoal/60">SKU</dt>
                <dd className="font-medium">{product.sku}</dd>
              </div>
            )}
            <div className="flex justify-between px-5 py-3">
              <dt className="text-charcoal/60">Delivery charge</dt>
              <dd className="font-medium">Confirmed by phone</dd>
            </div>
            {foodRows.filter((r) => r.label !== "Net weight").map((row) => (
              <div key={row.label} className="flex justify-between gap-6 px-5 py-3">
                <dt className="text-charcoal/60 shrink-0">{row.label}</dt>
                <dd className="font-medium text-right">{row.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6">
            <ProductDetailActions product={product} />
          </div>

          <div className="mt-6">
            <PendingNotice>
              Questions about this jar or availability? Call{" "}
              <a href={SITE.phoneHref} className="font-semibold underline">{SITE.phoneDisplay}</a>.
            </PendingNotice>
          </div>
        </div>
      </div>

      <ProductTabs product={product} />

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
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} sharedImageTransition />
            ))}
          </div>
        </section>
      )}
      <RecentlyViewed currentId={product.id} />
    </main>
  );
}
