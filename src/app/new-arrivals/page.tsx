import type { Metadata } from "next";
import { CollectionPage } from "@/components/collection-page";

export const metadata: Metadata = {
  title: "New Arrivals",
  description: "Latest Pickloo chicken pickle jars in 250g, 500g and 1000g sizes.",
};

export default function NewArrivalsPage() {
  return (
    <CollectionPage
      title="New Arrivals"
      intro="The current Pickloo range, fresh from Inaruwa."
      note="The current Pickloo jars. New products will be listed here as they are confirmed."
    />
  );
}
