import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";
import { POLICIES } from "@/lib/policies";

export const metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "The terms that apply when you order from Pickloo.",
  path: "/terms",
});

export default function Page() {
  const doc = POLICIES.terms;
  return (
    <PolicyPage contentKey="terms" title={doc.title} intro={doc.intro} sections={doc.sections} />
  );
}
