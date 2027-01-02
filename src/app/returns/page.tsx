import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";
import { buildPolicies } from "@/lib/policies";
import { getSetupValues } from "@/lib/server/setup";

export const metadata = pageMetadata({
  title: "Returns & Refunds",
  description:
    "What to do if a Pickloo jar arrives damaged or wrong.",
  path: "/returns",
});

export default async function Page() {
  const doc = buildPolicies(await getSetupValues()).returns;
  return (
    <PolicyPage contentKey="returns" title={doc.title} intro={doc.intro} sections={doc.sections} />
  );
}
