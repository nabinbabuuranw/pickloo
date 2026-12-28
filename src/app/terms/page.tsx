import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";

export const metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "The terms that apply when you order from Pickloo.",
  path: "/terms",
});

export default function Page() {
  return (
    <PolicyPage contentKey="terms"
      title="Terms & Conditions"
      intro="The basic terms for ordering from Pickloo."
      sections={[
      { heading: "Ordering", body: ["Placing an order on this website is a request to buy. We confirm every order by phone before dispatch; an order is final once confirmed on that call."] },
      { heading: "Prices and payment", body: ["Prices are shown in Nepalese Rupees (NPR). Payment is Cash on Delivery. The delivery charge is shown at checkout for your district and area and is included in the order total."] },
      { heading: "Product information", body: ["Jar sizes and prices are shown on each product page. If we spot an error in a price or description, we will tell you on the confirmation call before dispatch."] },
      { heading: "Accounts", body: ["Keep your account sign-in details to yourself. You are responsible for orders placed through your account."] },
      ]}
    />
  );
}
