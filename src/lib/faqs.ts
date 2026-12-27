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
      "Cash on Delivery is the current payment method. eSewa, Khalti and Fonepay are planned and will be announced once merchant setup is complete.",
  },
  {
    question: "Can I order on this website right now?",
    answer:
      "Online ordering is not open yet. To ask about ordering today, call us or message us on Instagram/TikTok.",
  },
  {
    question: "What are the delivery areas and charges?",
    answer:
      "Delivery areas, charges and times are to be confirmed by the owner before launch. We don't publish delivery promises we haven't verified.",
  },
  {
    question: "What are the ingredients, allergens and shelf life?",
    answer:
      "Formal ingredient, allergen, expiry and storage information is pending owner-verified labelling and will be published here once confirmed.",
  },
  {
    question: "How do I contact Pickloo?",
    answer: `Call ${SITE.phoneDisplay}, email ${SITE.email}, or find us on Instagram and TikTok as @pickloo.np.`,
  },
];
