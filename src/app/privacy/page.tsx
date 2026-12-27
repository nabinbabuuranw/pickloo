import { pageMetadata } from "@/lib/seo";
import { PolicyPage } from "@/components/policy-page";

export const metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "What Pickloo stores when you order, and what it never does.",
  path: "/privacy",
});

export default function Page() {
  return (
    <PolicyPage contentKey="privacy"
      title="Privacy Policy"
      intro="How Pickloo handles your personal information."
      sections={[
      { heading: "What we collect", body: ["When you order, we collect your name, phone number, email (if you give one) and delivery address so we can fulfil and confirm your order. If you create an account, sign-in is handled by our authentication provider (Clerk). Support messages and newsletter sign-ups store what you send us."] },
      { heading: "How we use it", body: ["Your details are used to process orders, confirm delivery by phone, provide support, and \u2014 only if you subscribed \u2014 send store news. We do not sell your personal information."] },
      { heading: "Payments", body: ["Orders are Cash on Delivery. We do not collect or store card details on this website."] },
      { heading: "Cookies and local storage", body: ["The site stores your cart and wishlist in your browser, and uses cookies needed for sign-in."] },
      { heading: "Your choices", body: ["To ask what information we hold about you, or to correct or delete it, contact us using the details below."] },
      ]}
    />
  );
}
