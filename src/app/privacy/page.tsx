import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";
import { buildPolicies } from "@/lib/policies";
import { getSetupValues } from "@/lib/server/setup";

export const metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "What Pickloo stores when you order, and what it never does.",
  path: "/privacy",
});

export default async function Page() {
  const doc = buildPolicies(await getSetupValues()).privacy;
  return (
    <PolicyPage contentKey="privacy" title={doc.title} intro={doc.intro} sections={doc.sections} />
  );
}
