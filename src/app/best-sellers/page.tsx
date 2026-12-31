import { pageMetadata } from "@/lib/seo";
import { CollectionPage } from "@/components/collection-page";

export const metadata = pageMetadata({
  title: "Best Sellers",
  description:
    "Pickloo chicken pickle jars in 250 gm, 500 gm and 1000 gm sizes.",
  path: "/best-sellers",
  image: "/images/pickloo/hero-three-jars.jpg",
});

export default function BestSellersPage() {
  return (
    <CollectionPage
      title="Best Sellers"
      intro="The Pickloo family — signature chicken pickle in three jar sizes."
      note="The full Pickloo range. Sales rankings will appear here once we have real sales data — none are claimed yet."
    />
  );
}
