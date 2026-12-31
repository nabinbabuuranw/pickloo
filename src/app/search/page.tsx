import type { Metadata } from "next";
import { PageShell } from "@/components/ui";
import { ShopBrowser } from "@/components/shop-browser";
import { getCatalogue } from "@/lib/server/catalogue";

export const metadata: Metadata = {
  title: "Search",
  description: "Search Pickloo products.",
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const q = params.q ?? "";
  const { products, categories } = await getCatalogue();
  return (
    <PageShell title="Search" intro={q ? `Results for “${q}”` : "Search the Pickloo catalogue."}>
      <ShopBrowser searchFirst initialQuery={q} key={q} products={products} categories={categories} />
    </PageShell>
  );
}
