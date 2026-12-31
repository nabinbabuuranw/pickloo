import { pageMetadata } from "@/lib/seo";
import { CollectionPage } from "@/components/collection-page";

export const metadata = pageMetadata({
  title: "Full Range",
  description:
    "Pickloo chicken pickle jars in 250 gm, 500 gm and 1000 gm sizes.",
  path: "/best-sellers",
  image: "/images/pickloo/hero-three-jars.jpg",
});

export default function BestSellersPage() {
  return (
    <CollectionPage
      title="Full Range"
      path="/best-sellers"
      intro="The Pickloo family — signature chicken pickle in three jar sizes."
      note="This is the full Pickloo range — every jar size we sell, with no sales-ranking claim."
    />
  );
}
