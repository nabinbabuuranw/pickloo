import { formatNpr } from "./money";
import { SITE } from "./site";

/**
 * FAQ content shared by /faq and the homepage FAQ section.
 *
 * Sizes, prices and availability are DERIVED from the live catalogue
 * (buildFaqs) — never hardcoded here, so an admin price/archive/stock
 * change cannot leave stale claims on the storefront. The static FAQS
 * list keeps only catalogue-independent answers (plus generic
 * "see the shop" pointers) for demo/support contexts that have no
 * catalogue to derive from.
 */
export interface FaqItem {
  question: string;
  answer: string;
}

/** Catalogue shape buildFaqs needs (server Product satisfies this). */
export interface FaqCatalogueProduct {
  name: string;
  weightGrams: number;
  pricePaisa: number;
  /** null/undefined = stock unknown; never claim availability then. */
  stock?: number | null;
  allowPreorder?: boolean;
}

const BASE_FAQS: FaqItem[] = [
  {
    question: "What is Pickloo?",
    answer:
      "Pickloo is a growing Nepali food brand from Inaruwa-1, Sunsari. Our signature product is a small-batch, handcrafted chicken pickle — spicy and masala-daar, made for dal-bhat, noodles and snacks.",
  },
  {
    question: "What sizes are available?",
    answer:
      "Jar sizes are listed on the shop page with their current prices — check there for the sizes on sale right now.",
  },
  {
    question: "How much does it cost?",
    answer:
      "Current jar prices are shown on the shop and product pages. Delivery is charged by area and shown at checkout.",
  },
  {
    question: "How do I pay?",
    answer:
      "Cash on Delivery — pay in cash when your order arrives. eSewa, Khalti and Fonepay are not available.",
  },
  {
    question: "Can I order on this website right now?",
    answer:
      "Yes — order on this website with Cash on Delivery, or call/WhatsApp us.",
  },
  {
    question: "What are the delivery areas and charges?",
    answer:
      "Delivery fees vary by district and area, and the fee for your area is shown at checkout once you pick it. Do not assume delivery is free: if a free-delivery threshold applies to your area, it will be listed on the Delivery Areas & Fees page and shown at checkout. If your area is not listed, call or WhatsApp us and we will confirm whether we can deliver, and the charge, before dispatch.",
  },
  {
    question: "What are the ingredients, allergens and shelf life?",
    answer:
      "Ingredient, allergen, expiry and storage information is not provided on the product page. Call or WhatsApp us before ordering if you need it.",
  },
  {
    question: "Is Pickloo the same as chicken achar?",
    answer:
      "Yes — chicken pickle and chicken achar are the same thing. Pickloo is our small-batch chicken achar (चिकन अचार), also called mangsher achar, made in Inaruwa, Sunsari.",
  },
  {
    question: "Do you deliver outside Sunsari?",
    answer:
      "Delivery areas and fees are listed on the Delivery Areas & Fees page. Where your area is not listed yet, call or WhatsApp us and we will confirm on the phone before dispatch — we do not promise delivery we cannot make.",
  },
  {
    question: "How long does an opened jar keep?",
    answer:
      "Shelf life and storage are confirmed on the packet and on call. If that information is not on the product page yet, call or WhatsApp us before ordering and we will tell you exactly.",
  },
  {
    question: "How do I contact Pickloo?",
    answer: `Call ${SITE.phoneDisplay}, email ${SITE.email}, or find us on Instagram and TikTok as @pickloo.np.`,
  },
];

/** Catalogue-independent FAQs (demo/support fallback; no price claims). */
export const FAQS: FaqItem[] = BASE_FAQS;

function joinList(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/**
 * Availability sentence derived from tracked stock only. Unknown stock
 * (null) makes NO availability claim; a tracked 0 is stated plainly,
 * with pre-order wording only when the owner enabled it.
 */
export function availabilityAnswer(products: FaqCatalogueProduct[]): string {
  if (products.length === 0)
    return "No jars are listed right now — call or WhatsApp us and we will tell you what is available.";
  const notes = products.map((p) => {
    const label = `${p.name} ${p.weightGrams} gm`;
    if (p.stock === null || p.stock === undefined)
      return `${label}: stock is confirmed when you order`;
    if (p.stock <= 0)
      return p.allowPreorder
        ? `${label}: sold out, pre-order open`
        : `${label}: sold out`;
    return `${label}: in stock`;
  });
  return `${joinList(notes)}. The product page shows the live status for each jar.`;
}

/**
 * FAQs with sizes/prices/availability derived from the live catalogue.
 * Pass the active products from getCatalogue(); an empty catalogue
 * degrades to honest "not listed right now" copy, never stale numbers.
 */
export function buildFaqs(products: FaqCatalogueProduct[]): FaqItem[] {
  const sorted = [...products].sort((a, b) => a.weightGrams - b.weightGrams);
  const sizes = sorted.length
    ? `Our chicken pickle comes in ${joinList(
        sorted.map((p) => `${p.weightGrams} gm (${p.name})`),
      )} jars.`
    : "No jar sizes are listed right now — call or WhatsApp us and we will tell you what is available.";
  const prices = sorted.length
    ? `${joinList(
        sorted.map((p) => `${formatNpr(p.pricePaisa)} (${p.weightGrams} gm)`),
      )}. Delivery is charged by area and shown at checkout.`
    : "No prices are listed right now because no jars are on sale — call or WhatsApp us for the latest.";
  return BASE_FAQS.map((faq) => {
    if (faq.question === "What sizes are available?")
      return { ...faq, answer: sizes };
    if (faq.question === "How much does it cost?")
      return { ...faq, answer: prices };
    if (faq.question === "Can I order on this website right now?")
      return {
        ...faq,
        answer: `Yes — order on this website with Cash on Delivery, or call/WhatsApp us. ${availabilityAnswer(sorted)}`,
      };
    return faq;
  });
}
