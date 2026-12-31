/** Policy text as data, so the pages and the support assistant read one source. */
import { PROMISE_SENTENCE } from "./delivery-promise";

/** OWNER: how long a customer has to report a problem after delivery. */
export const RETURN_WINDOW_HOURS = 48;
/** OWNER: working days from the confirmation call to a replacement or refund. */
export const REFUND_WORKING_DAYS = 5;
export interface PolicySection { heading: string; body: string[] }
export interface PolicyDoc { title: string; intro: string; sections: PolicySection[] }

export const POLICIES: Record<"shipping" | "returns" | "privacy" | "terms", PolicyDoc> = {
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
      { heading: "Damaged or wrong items", body: [`If your jar arrives damaged or you receive the wrong item, tell us within ${RETURN_WINDOW_HOURS} hours of delivery with your order ID and a description of the problem. The ${RETURN_WINDOW_HOURS} hours start when the jar is handed to you, not when it is dispatched.`] },
      { heading: "Before you pay", body: ["Pickloo orders are Cash on Delivery. If something is clearly wrong when your order arrives, tell the delivery person and contact us before paying."] },
      { heading: "What happens next", body: [`We reply within 2 working days of your message to agree whether this is a replacement or a refund. A replacement or refund is completed within ${REFUND_WORKING_DAYS} working days of that call. We refund by the method we agree with you on the call.`] },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro: "How Pickloo handles your personal information.",
    sections: [
      { heading: "What we collect", body: ["When you order, we collect your name, phone number, email (if you give one) and delivery address so we can fulfil and confirm your order. If you create an account, sign-in is handled by our authentication provider (Clerk). Support messages and newsletter sign-ups store what you send us."] },
      { heading: "How we use it", body: ["Your details are used to process orders, confirm delivery by phone, provide support, and, only if you subscribed, send store news. We do not sell your personal information."] },
      { heading: "Payments", body: ["Orders are Cash on Delivery. We do not collect or store card details on this website."] },
      { heading: "Cookies and local storage", body: ["The site stores your cart and wishlist in your browser, and uses cookies needed for sign-in."] },
      { heading: "Support chat", body: ["Our support chat is answered with the help of an AI model run by a third-party provider. The text of your messages is sent to that provider to generate a reply. Phone numbers and email addresses are removed from your message before it is sent, and the chat is not used to train any model. If you would rather not use it, call or email us instead."] },
      { heading: "Your choices", body: ["To ask what information we hold about you, or to correct or delete it, contact us using the details below."] },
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
