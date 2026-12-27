import type { Metadata } from "next";
import { PageShell } from "@/components/ui";
import { ShopBrowser } from "@/components/shop-browser";
import { getCatalogue } from "@/lib/server/catalogue";

export const metadata: Metadata = {
  title: "Shop",
  description: "Shop Pickloo chicken pickle — 250g, 500g and 1000g jars.",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ wishlist?: string; q?: string }>;
}) {
  const params = await searchParams;
  const { products, categories } = await getCatalogue();
  return (
    <PageShell
      title="Shop Pickloo"
      intro="Signature chicken pickle in three jar sizes."
    >
      <ShopBrowser wishlistOnly={params.wishlist === "1"} initialQuery={params.q ?? ""} key={params.q ?? ""} products={products} categories={categories} />
    </PageShell>
  );
}
