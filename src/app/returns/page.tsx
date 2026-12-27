import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";

export const metadata = pageMetadata({
  title: "Returns & Refunds",
  description:
    "What to do if a Pickloo jar arrives damaged or wrong.",
  path: "/returns",
});

export default function Page() {
  return (
    <PolicyPage contentKey="returns"
      title="Returns & Refunds"
      intro="If something is wrong with your order, talk to us."
      sections={[
      { heading: "Damaged or wrong items", body: ["If your jar arrives damaged or you receive the wrong item, contact us as soon as you can with your order ID and a description of the problem. We will help sort it out."] },
      { heading: "Before you pay", body: ["Pickloo orders are Cash on Delivery. If something is clearly wrong when your order arrives, tell the delivery person and contact us before paying."] },
      ]}
    />
  );
}
