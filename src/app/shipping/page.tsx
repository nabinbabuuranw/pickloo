import type { Metadata } from "next";
import { PolicyPage } from "@/components/policy-page";

export const metadata: Metadata = {
  title: "Shipping Policy",
  description: "Delivery information for Pickloo orders: Cash on Delivery, per-area delivery fees, delivery charge confirmed by phone where no area fee applies.",
};

export default function Page() {
  return (
    <PolicyPage contentKey="shipping"
      title="Shipping Policy"
      intro="How Pickloo orders are delivered."
      sections={[
      { heading: "Cash on Delivery", body: ["Pickloo orders are paid in cash when your jars arrive. No online payment is needed to place an order."] },
      { heading: "Delivery charge", body: ["Where a delivery area fee applies, it is shown at checkout for your district and area and added to your order total — see the Delivery Areas & Fees page (/delivery) for the full list, including free-delivery thresholds. Where no area fee applies yet, the delivery charge is confirmed by phone after you place your order, before dispatch, so there are no surprise fees online."] },
      { heading: "Order confirmation", body: ["After you order, we call the phone number you gave to confirm your delivery details and the delivery charge. Please keep that phone reachable."] },
      { heading: "Tracking your order", body: ["Use the Track Order page with your order ID (for example PKL-123456) and the phone number from your order to see its status."] },
      ]}
    />
  );
}
