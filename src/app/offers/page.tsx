import { pageMetadata } from "@/lib/seo";
import { CollectionPage } from "@/components/collection-page";

export const metadata = pageMetadata({
  title: "Offers on Pickloo Jars",
  description:
    "Current prices for Pickloo chicken pickle jars, and any offer terms if an offer is running.",
  path: "/offers",
  image: "/images/pickloo/jar-250g.jpg",
});

export default function OffersPage() {
  return (
    <CollectionPage
      title="Offers"
      intro="The current Pickloo jar range, at the price shown on each jar."
      note="No extra promotions are running yet. If an offer starts, its terms will be stated here — the price shown on each jar is the price for that jar, with delivery calculated separately."
    />
  );
}
