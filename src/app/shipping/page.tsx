import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";
import { buildPolicies } from "@/lib/policies";
import { getSetupValues } from "@/lib/server/setup";

export const metadata = pageMetadata({
  title: "Shipping & Delivery",
  description:
    "How Pickloo jars reach you: delivery areas, fees and timing across Nepal.",
  path: "/shipping",
});

export default async function Page() {
  const doc = buildPolicies(await getSetupValues()).shipping;
  return (
    <PolicyPage contentKey="shipping" title={doc.title} intro={doc.intro} sections={doc.sections} />
  );
}
