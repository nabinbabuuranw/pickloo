import { pageMetadata } from "@/lib/seo";
import { FadeImage } from "@/components/motion/fade-image";
import Link from "next/link";
import { getCatalogue } from "@/lib/server/catalogue";
import { PageShell } from "@/components/ui";

export const metadata = pageMetadata({
  title: "Pickloo Categories",
  description:
    "Chicken pickle, the Pickloo Family range, and what goes with it.",
  path: "/categories",
  image: "/images/pickloo/four-jars-dark.jpg",
});

export default async function CategoriesPage() {
  const { products: PRODUCTS, categories: CATEGORIES } = await getCatalogue();
  return (
    <PageShell title="Categories" intro="Browse Pickloo achar by category — chicken pickle from Inaruwa, Sunsari.">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((category) => {
          const count = PRODUCTS.filter((p) => p.category === category.slug).length;
          return (
            <Link
              key={category.slug}
              href="/shop"
              className="bg-white rounded-[2rem] border border-line shadow-card p-6 hover:shadow-md transition-shadow focus-visible:outline-2 focus-visible:outline-primary-dark"
            >
              <span className="relative block aspect-[16/9] overflow-hidden rounded-2xl">
                <FadeImage src="/images/pickloo/size-lineup.jpg" alt="Pickloo chicken pickle jars in a size lineup" fill sizes="(max-width: 640px) 90vw, 400px" className="object-cover" />
              </span>
              <h2 className="mt-4 text-lg font-bold text-charcoal">{category.name}</h2>
              <p className="text-sm text-charcoal/65 mt-1">{category.description}</p>
              <p className="text-sm font-semibold text-primary-dark mt-3">
                {count} product{count === 1 ? "" : "s"} →
              </p>
            </Link>
          );
        })}
      </div>
      <p className="mt-6 text-sm text-charcoal/65">
        Chicken pickle in 250 gm, 500 gm and 1000 gm jars.
      </p>
    </PageShell>
  );
}
