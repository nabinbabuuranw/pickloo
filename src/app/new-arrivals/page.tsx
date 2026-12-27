import { pageMetadata } from "@/lib/seo";
import { CollectionPage } from "@/components/collection-page";

export const metadata = pageMetadata({
  title: "New Jars",
  description:
    "The latest Pickloo chicken pickle jars.",
  path: "/new-arrivals",
  image: "/images/pickloo/jar-and-bowl.jpg",
});

export default function NewArrivalsPage() {
  return (
    <CollectionPage
      title="New Arrivals"
      intro="The current Pickloo range, fresh from Inaruwa."
      note="The current Pickloo jars."
    />
  );
}
