import type { Metadata } from "next";
import { CollectionPage } from "@/components/collection-page";

export const metadata: Metadata = {
  title: "Offers",
  description: "Current Pickloo price savings on chicken pickle jars.",
};

export default function OffersPage() {
  return (
    <CollectionPage
      title="Offers"
      intro="Savings against the compare-at price on each jar."
      note="Only the compare-at savings shown on each product apply. No extra promotions are running yet."
    />
  );
}
