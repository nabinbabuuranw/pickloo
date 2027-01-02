/** Policy text as data, so the pages and the support assistant read one source. */
import { PROMISE_SENTENCE } from "./delivery-promise";

/**
 * Owner policy numbers live in setup_values (Admin → Setup), not in
 * code: until the owner sets them, the returns page states no number
 * rather than publishing an unconfirmed one. These are only the
 * placeholder examples shown in the setup form.
 */
export const EXAMPLE_RETURN_WINDOW_HOURS = 48;
export const EXAMPLE_REFUND_WORKING_DAYS = 5;

export interface PolicyValues {
  returnWindowHours: number | null;
  refundWorkingDays: number | null;
}
export interface PolicySection { heading: string; body: string[] }
export interface PolicyDoc { title: string; intro: string; sections: PolicySection[] }

export function buildPolicies(
  values: PolicyValues = { returnWindowHours: null, refundWorkingDays: null },
): Record<"shipping" | "returns" | "privacy" | "terms", PolicyDoc> {
  const returnWindow = values.returnWindowHours;
  const refundDays = values.refundWorkingDays;
  return {
  shipping: {
    title: "Shipping Policy",
    intro: "How Pickloo orders are delivered.",
    sections: [
      { heading: "Cash on Delivery", body: ["Pickloo orders are paid in cash when your jars arrive. No online payment is needed to place an order."] },
      { heading: "Delivery time", body: [PROMISE_SENTENCE] },
      { heading: "Delivery charge", body: ["Where a delivery area fee applies, it is shown at checkout for your district and area and added to your order total. See the Delivery Areas & Fees page (/delivery) for the full list, including any free-delivery threshold that applies to an area. Where no area fee applies yet, the delivery charge is confirmed by phone after you place your order, before dispatch."] },
      { heading: "Order confirmation", body: ["After you order, we call the phone number you gave to confirm your delivery details and the delivery charge. Please keep that phone reachable."] },
      { heading: "Tracking your order", body: ["Use the Track Order page with your order ID (for example PKL-123456) and the phone number from your order to see its status."] },
    ],
  },
  returns: {
    title: "Returns & Refunds",
    intro: "If something is wrong with your order, talk to us.",
    sections: [
      { heading: "Damaged or wrong items", body: [returnWindow
        ? `If your jar arrives damaged or you receive the wrong item, tell us within ${returnWindow} hours of delivery with your order ID and a description of the problem. The ${returnWindow} hours start when the jar is handed to you, not when it is dispatched.`
        : "If your jar arrives damaged or you receive the wrong item, tell us as soon as you can after delivery with your order ID and a description of the problem."] },
      { heading: "Before you pay", body: ["Pickloo orders are Cash on Delivery. If something is clearly wrong when your order arrives, tell the delivery person and contact us before paying."] },
      { heading: "What happens next", body: [`We reply within 2 working days of your message to agree whether this is a replacement or a refund.${refundDays ? ` A replacement or refund is completed within ${refundDays} working days of that call.` : ""} We refund by the method we agree with you on the call.`] },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro: "How Pickloo handles your personal information.",
    sections: [
      { heading: "What we hold", body: ["For every order we hold your name, phone number, email (if you give one), delivery address, the items and totals. If you create an account, we also hold your sign-in email and the link between your account and your orders, so your order history is there when you sign in. Sign-in is run by Clerk, our authentication provider — Clerk holds your password, not Pickloo. Support messages and newsletter sign-ups store what you send us."] },
      { heading: "Why we hold it", body: ["To deliver and confirm your order, to keep your order history, to answer support questions, and to keep the sales records our accounts need. Only if you subscribed do we send store news. We do not sell your personal information."] },
      { heading: "How long we keep it", body: ["Order and payment records are kept as long as our accounts and tax records require. Your account profile is kept until you ask us to close it. Support messages are kept for 2 years. If you close your account, the account and its sign-in are deleted, and the order rows are kept for the finance record with your name, phone and address replaced, so the money trail survives without your personal details."] },
      { heading: "Who else sees it", body: ["Clerk (sign-in), Neon (database), Vercel (hosting), Resend (order emails, when configured), Meta/WhatsApp (order notifications, when configured), and the AI provider used by the support chat (see below). We do not sell it."] },
      { heading: "Payments", body: ["Orders are Cash on Delivery. We do not collect or store card details on this website."] },
      { heading: "Cookies and local storage", body: ["Your cart, wishlist, checkout draft and coupon live in your browser's local storage. Sign-in uses Clerk cookies."] },
      { heading: "Support chat", body: ["Our support chat is answered with the help of an AI model run by a third-party provider. The text of your messages is sent to that provider to generate a reply. Phone numbers and email addresses are removed from your message before it is sent, and the chat is not used to train any model. If you would rather not use it, call or email us instead."] },
      { heading: "Your choices", body: ["To ask what information we hold about you, to correct it, or to close your account, contact us at iconiquepickloo@gmail.com or WhatsApp +977 9716311232. We reply within 7 working days."] },
    ],
  },
  terms: {
    title: "Terms & Conditions",
    intro: "The basic terms for ordering from Pickloo.",
    sections: [
      { heading: "Ordering", body: ["Placing an order on this website is a request to buy. We confirm every order by phone before dispatch; an order is final once confirmed on that call."] },
      { heading: "Prices and payment", body: ["Prices are shown in Nepalese Rupees (NPR). Payment is Cash on Delivery. Where a delivery area fee applies it is shown at checkout and included in the order total; where no area fee applies yet, the delivery charge is confirmed by phone before dispatch."] },
      { heading: "Product information", body: ["Jar sizes and prices are shown on each product page. If we spot an error in a price or description, we will tell you on the confirmation call before dispatch."] },
      { heading: "Accounts", body: ["Keep your account sign-in details to yourself. You are responsible for orders placed through your account."] },
      { heading: "Content and copying", body: ["The text, product photography, logo and other content on this website belong to Pickloo. Please do not copy, scrape or reuse them on other websites, shops or social media, and do not use them to train AI models or build datasets, without our written permission first. AI training crawlers and AI answer fetchers are disallowed in our robots.txt. Sharing a link to this website is always welcome. To ask for permission, contact us using the details below."] },
    ],
  },
  };
}

/** No owner values: number-free wording (demo/support fallback). */
export const POLICIES = buildPolicies();
