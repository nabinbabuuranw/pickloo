import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";
import { buildPolicies } from "@/lib/policies";
import { getSetupValues } from "@/lib/server/setup";

export const metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "The terms that apply when you order from Pickloo.",
  path: "/terms",
});

export default async function Page() {
  const doc = buildPolicies(await getSetupValues()).terms;
  return (
    <PolicyPage contentKey="terms" title={doc.title} intro={doc.intro} sections={doc.sections} />
  );
}
