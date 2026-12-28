import { nprToPaisa } from "./money";

/**
 * DEMO CATALOGUE — migration references from the owner brief (2026-12-26).
 * Prices are historical storefront data and require owner confirmation
 * before production launch. Stock, ingredients, allergens, expiry and
 * nutrition are NOT verified and are deliberately absent.
 *
 * "Beast Very Large Pickloo" (2000g) appeared only in the old FAQ and is
 * intentionally NOT listed until the owner verifies price/availability.
 */

export interface Product {
  id: string;
  slug: string;
  name: string;
  weightGrams: number;
  pricePaisa: number;
  originalPricePaisa: number;
  category: string;
  description: string;
  /** Owner-supplied brand/product photo (2026-12-27). */
  image: string;
  imageAlt: string;
  gallery: { src: string; alt: string }[];
  /** DB stock when known; null/undefined = unknown, never claim availability. */
  stock?: number | null;
  /** Per-variant low-stock threshold (DB, default 10). */
  lowStockThreshold?: number;
  /** Owner-enabled: out-of-stock jars can be pre-ordered (COD only). */
  allowPreorder?: boolean;
  /** Owner-set expected dispatch date (YYYY-MM-DD) for pre-orders. */
  preorderDispatchDate?: string | null;
  sku?: string;
  /** Food info — render ONLY filled fields; never invent values. */
  food?: ProductFoodInfo;
}

export interface ProductFoodInfo {
  ingredients?: string;
  allergens?: string;
  netWeight?: string;
  shelfLife?: string;
  storage?: string;
  foodLicence?: string;
}

/** Food-info rows for display; unknown values read "Not provided". */
export function foodInfoRows(
  product: Product,
): { label: string; value: string }[] {
  const f = product.food ?? {};
  const rows: [string, string | undefined][] = [
    ["Ingredients", f.ingredients],
    ["Allergens", f.allergens],
    ["Net weight", f.netWeight],
    ["Shelf life", f.shelfLife],
    ["Storage", f.storage],
    ["Food licence", f.foodLicence],
  ];
  return rows.map(([label, value]) => ({
    label,
    value: value && value.trim().length > 0 ? value.trim() : "Not provided",
  }));
}

export const CATEGORIES = [
  {
    slug: "chicken-pickle",
    name: "Pickloo Family",
    description: "Pickloo's signature chicken pickle — small-batch, handcrafted, spicy and masala-daar.",
  },
] as const;

export const PRODUCTS: Product[] = [
  {
    id: "cute-little-pickloo-250g",
    slug: "cute-little-pickloo-250g",
    name: "Cute Little Pickloo",
    weightGrams: 250,
    pricePaisa: nprToPaisa(475),
    originalPricePaisa: nprToPaisa(600),
    category: "chicken-pickle",
    description:
      "The first-taste jar: Cute Little Pickloo 250g chicken achar for trying Pickloo or carrying a small jar of spicy, masala-daar chicken pickle for dal-bhat, noodles and snacks.",
    image: "/images/pickloo/product-250g.jpg",
    imageAlt: "Pickloo chicken pickle 250gm jar packshot with maroon cloth cover and wooden spoon",
    gallery: [
      { src: "/images/pickloo/product-250g.jpg", alt: "Pickloo chicken pickle 250gm jar packshot with maroon cloth cover and wooden spoon" },
      { src: "/images/pickloo/jar-250g.jpg", alt: "Pickloo chicken pickle 250gm jar with maroon cloth cover and wooden spoon" },
      { src: "/images/pickloo/dal-bhat-pairing.jpg", alt: "Pickloo chicken pickle jar beside a dal-bhat thali" },
      { src: "/images/pickloo/size-lineup.jpg", alt: "Pickloo chicken pickle jars in a size lineup" },
    ],
  },
  {
    id: "lovely-medium-pickloo-500g",
    slug: "lovely-medium-pickloo-500g",
    name: "Lovely Medium Pickloo",
    weightGrams: 500,
    pricePaisa: nprToPaisa(950),
    originalPricePaisa: nprToPaisa(1200),
    category: "chicken-pickle",
    description:
      "The everyday jar: Lovely Medium Pickloo 500g chicken achar, the regular household size of spicy, masala-daar chicken pickle for dal-bhat, noodles and snacks.",
    image: "/images/pickloo/product-500g.jpg",
    imageAlt: "Pickloo chicken pickle 500gm jar packshot with maroon cloth cover and wooden spoon",
    gallery: [
      { src: "/images/pickloo/product-500g.jpg", alt: "Pickloo chicken pickle 500gm jar packshot with maroon cloth cover and wooden spoon" },
      { src: "/images/pickloo/jar-and-bowl.jpg", alt: "Pickloo chicken pickle jar with maroon cloth cover beside a bowl of chicken pickle" },
      { src: "/images/pickloo/dal-bhat-pairing.jpg", alt: "Pickloo chicken pickle jar beside a dal-bhat thali" },
      { src: "/images/pickloo/hero-three-jars.jpg", alt: "Three Pickloo chicken pickle jars with maroon cloth covers" },
    ],
  },
  {
    id: "hot-large-pickloo-1000g",
    slug: "hot-large-pickloo-1000g",
    name: "Hot Large Pickloo",
    weightGrams: 1000,
    pricePaisa: nprToPaisa(1800),
    originalPricePaisa: nprToPaisa(2400),
    category: "chicken-pickle",
    description:
      "The household jar: Hot Large Pickloo 1kg chicken achar for families and shared kitchens that want spicy, masala-daar chicken pickle ready for dal-bhat, noodles and snacks.",
    image: "/images/pickloo/product-1000g.jpg",
    imageAlt: "Pickloo chicken pickle 1000gm jar packshot with maroon cloth cover and wooden spoon",
    gallery: [
      { src: "/images/pickloo/product-1000g.jpg", alt: "Pickloo chicken pickle 1000gm jar packshot with maroon cloth cover and wooden spoon" },
      { src: "/images/pickloo/four-jars-dark.jpg", alt: "Pickloo chicken pickle jars with maroon cloth covers on a wooden table" },
      { src: "/images/pickloo/hero-three-jars.jpg", alt: "Three Pickloo chicken pickle jars with maroon cloth covers" },
      { src: "/images/pickloo/dal-bhat-pairing.jpg", alt: "Pickloo chicken pickle jar beside a dal-bhat thali" },
    ],
  },
];

/** Packshots are portrait on white — render object-contain on white, not cropped. */
export function isPackshot(src: string): boolean {
  return src.includes("/product-");
}

export function getProductBySlug(slug: string): Product | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export function relatedProducts(product: Product, limit = 3): Product[] {
  return PRODUCTS.filter((p) => p.id !== product.id && p.category === product.category).slice(0, limit);
}

export function productAlt(product: Product): string {
  const base = `${product.name} ${product.weightGrams}g chicken pickle jar`;
  return product.imageAlt?.trim() || `${base}, made by Pickloo in Inaruwa, Sunsari, Nepal`;
}
