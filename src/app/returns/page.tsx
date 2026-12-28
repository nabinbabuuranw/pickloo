import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";
import { POLICIES } from "@/lib/policies";

export const metadata = pageMetadata({
  title: "Returns & Refunds",
  description:
    "What to do if a Pickloo jar arrives damaged or wrong.",
  path: "/returns",
});

export default function Page() {
  const doc = POLICIES.returns;
  return (
    <PolicyPage contentKey="returns" title={doc.title} intro={doc.intro} sections={doc.sections} />
  );
}
