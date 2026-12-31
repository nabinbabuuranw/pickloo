import { pageMetadata } from "@/lib/seo";
import { CollectionPage } from "@/components/collection-page";

export const metadata = pageMetadata({
  title: "Current Range",
  description:
    "The current full range of Pickloo chicken pickle jars.",
  path: "/new-arrivals",
  image: "/images/pickloo/jar-and-bowl.jpg",
});

export default function NewArrivalsPage() {
  return (
    <CollectionPage
      title="Current Range"
      path="/new-arrivals"
      intro="The current full Pickloo range from Inaruwa."
      note="This page shows the full current range — 250 gm, 500 gm and 1000 gm jars."
    />
  );
}
