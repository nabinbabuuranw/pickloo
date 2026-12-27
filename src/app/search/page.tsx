import type { Metadata } from "next";
import { PageShell } from "@/components/ui";
import { ShopBrowser } from "@/components/shop-browser";

export const metadata: Metadata = {
  title: "Search",
  description: "Search Pickloo products.",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const q = params.q ?? "";
  return (
    <PageShell title="Search" intro={q ? `Results for “${q}”` : "Search the Pickloo catalogue."}>
      <ShopBrowser initialQuery={q} key={q} />
    </PageShell>
  );
}
