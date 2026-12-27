import type { Metadata } from "next";
import { CollectionPage } from "@/components/collection-page";

export const metadata: Metadata = {
  title: "Best Sellers",
  description: "Pickloo chicken pickle jars in 250g, 500g and 1000g sizes.",
};

export default function BestSellersPage() {
  return (
    <CollectionPage
      title="Best Sellers"
      intro="The Pickloo family — signature chicken pickle in three jar sizes."
      note="The full Pickloo range. Sales rankings will appear here once we have real sales data — none are claimed yet."
    />
  );
}
