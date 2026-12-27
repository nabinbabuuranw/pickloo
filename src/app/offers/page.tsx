import { pageMetadata } from "@/lib/seo";
import { CollectionPage } from "@/components/collection-page";

export const metadata = pageMetadata({
  title: "Offers on Pickloo Jars",
  description:
    "Current offers on Pickloo chicken pickle jars.",
  path: "/offers",
  image: "/images/pickloo/jar-250g.jpg",
});

export default function OffersPage() {
  return (
    <CollectionPage
      title="Offers"
      intro="Savings against the compare-at price on each jar."
      note="Only the compare-at savings shown on each product apply. No extra promotions are running yet."
    />
  );
}
