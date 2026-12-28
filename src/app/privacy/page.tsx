import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";
import { POLICIES } from "@/lib/policies";

export const metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "What Pickloo stores when you order, and what it never does.",
  path: "/privacy",
});

export default function Page() {
  const doc = POLICIES.privacy;
  return (
    <PolicyPage contentKey="privacy" title={doc.title} intro={doc.intro} sections={doc.sections} />
  );
}
