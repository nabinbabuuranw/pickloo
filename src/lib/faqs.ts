import { SITE } from "./site";

/** Verified FAQ content shared by /faq and the homepage FAQ section. */
export const FAQS: { question: string; answer: string }[] = [
  {
    question: "What is Pickloo?",
    answer:
      "Pickloo is a growing Nepali food brand from Inaruwa-1, Sunsari. Our signature product is a small-batch, handcrafted chicken pickle — spicy and masala-daar, made for dal-bhat, noodles and snacks.",
  },
  {
    question: "What sizes are available?",
    answer:
      "Our chicken pickle comes in 250g (Cute Little Pickloo), 500g (Lovely Medium Pickloo) and 1000g (Hot Large Pickloo) jars.",
  },
  {
    question: "How much does it cost?",
    answer:
      "Rs. 475 (250g), Rs. 950 (500g) and Rs. 1,800 (1000g).",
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
      "Delivery charge is confirmed by phone after you order, unless your district shows a fee at checkout.",
  },
  {
    question: "What are the ingredients, allergens and shelf life?",
    answer:
      "Ingredient, allergen, expiry and storage information is not provided on the product page. Call or WhatsApp us before ordering if you need it.",
  },
  {
    question: "How do I contact Pickloo?",
    answer: `Call ${SITE.phoneDisplay}, email ${SITE.email}, or find us on Instagram and TikTok as @pickloo.np.`,
  },
];
