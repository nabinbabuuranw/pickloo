import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";
import { POLICIES } from "@/lib/policies";

export const metadata = pageMetadata({
  title: "Shipping & Delivery",
  description:
    "How Pickloo jars reach you: delivery areas, fees and timing across Nepal.",
  path: "/shipping",
});

export default function Page() {
  const doc = POLICIES.shipping;
  return (
    <PolicyPage contentKey="shipping" title={doc.title} intro={doc.intro} sections={doc.sections} />
  );
}
