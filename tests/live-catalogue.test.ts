import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cartItemCount,
  cartLines,
  cartSavingsPaisa,
  cartSubtotalPaisa,
  normaliseCatalogue,
  recentlyViewedProducts,
  resolveCatalogueProduct,
  searchCatalogue,
  unavailableCartLines,
  wishlistEntries,
  type CatalogueProduct,
} from "@/lib/cart-logic";
import { PRODUCTS } from "@/lib/products";

const read = (p: string) => readFileSync(p, "utf8");
const SMALL = "cute-little-pickloo-250g";
const MEDIUM = "lovely-medium-pickloo-500g";

/** DB-shaped payload: renamed/repriced/reimaged small jar, medium archived. */
function dbPayload(): unknown {
  return [
    {
      id: SMALL, slug: SMALL, name: "DB Renamed Jar", weightGrams: 250,
      pricePaisa: 52000, originalPricePaisa: 65000, category: "chicken-pickle",
      description: "", image: "https://cdn.example.test/db-250.jpg",
      imageAlt: "DB jar photo", gallery: [], stock: 7,
      lowStockThreshold: 3, allowPreorder: false, preorderDispatchDate: null,
      archived: false, isActive: true,
    },
    {
      id: MEDIUM, slug: MEDIUM, name: "Lovely Medium Pickloo", weightGrams: 500,
      pricePaisa: 95000, category: "chicken-pickle",
      image: "/images/pickloo/product-500g.jpg", stock: 0,
      archived: true, isActive: false,
    },
  ];
}

function liveCatalogue(): CatalogueProduct[] {
  const catalogue = normaliseCatalogue(dbPayload());
  if (!catalogue) throw new Error("payload should normalise");
  return catalogue;
}

describe("normaliseCatalogue (/api/products payload)", () => {
  it("keeps live DB price/name/image and falls back for omitted fields", () => {
    const [small] = liveCatalogue();
    expect(small.name).toBe("DB Renamed Jar");
    expect(small.pricePaisa).toBe(52000);
    expect(small.image).toBe("https://cdn.example.test/db-250.jpg");
    expect(small.stock).toBe(7);
    // Empty DB description/gallery fall back to the static product.
    expect(small.description).toBe(PRODUCTS[0].description);
    expect(small.gallery).toEqual(PRODUCTS[0].gallery);
  });

  it("carries the archived flag through", () => {
    const [, medium] = liveCatalogue();
    expect(medium.archived).toBe(true);
    expect(medium.isActive).toBe(false);
  });

  it("drops invalid entries, dedupes, and never crashes on junk", () => {
    const catalogue = normaliseCatalogue([
      null, "junk", 42, { id: "x" },
      { id: "new-jar", slug: "new-jar", name: "New Jar", weightGrams: 750, pricePaisa: 140000 },
      { id: "new-jar", slug: "new-jar", name: "Dupe", weightGrams: 750, pricePaisa: 1 },
      { id: "bad-price", slug: "bad-price", name: "Bad", weightGrams: 100, pricePaisa: -5 },
    ]);
    expect(catalogue).toHaveLength(1);
    expect(catalogue?.[0].name).toBe("New Jar");
    expect(catalogue?.[0].image).toBe("");
  });

  it("returns null for unusable payloads, [] for an authoritative empty shop", () => {
    expect(normaliseCatalogue(null)).toBeNull();
    expect(normaliseCatalogue({ products: [] })).toBeNull();
    expect(normaliseCatalogue([{ id: "x" }])).toBeNull();
    expect(normaliseCatalogue([])).toEqual([]);
  });
});

describe("cart lines from the live catalogue", () => {
  it("prices/names/images lines from the DB, not static data", () => {
    const catalogue = liveCatalogue();
    const items = [{ productId: SMALL, quantity: 2 }];
    const [line] = cartLines(items, catalogue);
    expect(line.name).toBe("DB Renamed Jar");
    expect(line.image).toBe("https://cdn.example.test/db-250.jpg");
    expect(line.unitPricePaisa).toBe(52000);
    expect(line.lineTotalPaisa).toBe(104000);
    expect(line.unavailable).toBe(false);
    expect(cartSubtotalPaisa(items, catalogue)).toBe(104000);
    expect(cartItemCount(items, catalogue)).toBe(2);
    // Savings vs DB compare-at: 2 x (650 - 520) = Rs. 260.
    expect(cartSavingsPaisa(items, catalogue)).toBe(26000);
  });

  it("static fallback still prices known jars before the fetch lands", () => {
    const items = [{ productId: SMALL, quantity: 1 }];
    expect(cartLines(items)[0].unitPricePaisa).toBe(47500);
    expect(cartSubtotalPaisa(items)).toBe(47500);
  });

  it("archived cart item: excluded from totals, surfaced honestly", () => {
    const catalogue = liveCatalogue();
    const items = [
      { productId: SMALL, quantity: 1 },
      { productId: MEDIUM, quantity: 3 },
    ];
    expect(cartLines(items, catalogue).map((l) => l.productId)).toEqual([SMALL]);
    expect(cartSubtotalPaisa(items, catalogue)).toBe(52000);
    expect(cartItemCount(items, catalogue)).toBe(1);
    const [gone] = unavailableCartLines(items, catalogue);
    expect(gone.productId).toBe(MEDIUM);
    expect(gone.name).toBe("Lovely Medium Pickloo");
    expect(gone.quantity).toBe(3);
    expect(gone.unavailable).toBe(true);
    expect(gone.unavailableReason).toBe("archived");
    expect(gone.lineTotalPaisa).toBe(0);
  });

  it("missing cart item: known jar keeps its name, unknown id does not crash", () => {
    const catalogue = liveCatalogue(); // large jar absent from DB payload
    const items = [
      { productId: "hot-large-pickloo-1000g", quantity: 1 },
      { productId: "beast-very-large-pickloo-2000g", quantity: 5 },
    ];
    expect(cartLines(items, catalogue)).toEqual([]);
    expect(cartSubtotalPaisa(items, catalogue)).toBe(0);
    const [known, unknown] = unavailableCartLines(items, catalogue);
    expect(known.name).toBe("Hot Large Pickloo");
    expect(known.unavailableReason).toBe("missing");
    expect(unknown.name).toBe("beast-very-large-pickloo-2000g");
    expect(unknown.unavailableReason).toBe("missing");
    expect(unknown.lineTotalPaisa).toBe(0);
  });
});

describe("header search + recently viewed on the live catalogue", () => {
  it("search finds the DB-renamed jar at the DB price, hides archived", () => {
    const catalogue = liveCatalogue();
    const hits = searchCatalogue(catalogue, "renamed");
    expect(hits.map((p) => p.id)).toEqual([SMALL]);
    expect(hits[0].pricePaisa).toBe(52000);
    expect(searchCatalogue(catalogue, "lovely")).toEqual([]); // archived
    expect(searchCatalogue(catalogue, "250 gm").map((p) => p.id)).toEqual([SMALL]);
    expect(searchCatalogue(catalogue, "  ")).toEqual([]);
  });

  it("recently viewed resolves live, drops archived/missing/current", () => {
    const catalogue = liveCatalogue();
    const items = recentlyViewedProducts(
      catalogue, [MEDIUM, SMALL, "gone-jar", SMALL], "some-current-jar",
    );
    expect(items.map((p) => p.id)).toEqual([SMALL]);
    expect(items[0].name).toBe("DB Renamed Jar");
    expect(recentlyViewedProducts(catalogue, [SMALL], SMALL)).toEqual([]);
  });
});

describe("wishlist + cart drawer/page on the live catalogue", () => {
  it("wishlist resolves DB name/price/image, keeps archived visible unavailable", () => {
    const entries = wishlistEntries(liveCatalogue(), [SMALL, MEDIUM], true);
    expect(entries[0].unavailable).toBe(false);
    expect(entries[0].product?.name).toBe("DB Renamed Jar");
    expect(entries[0].product?.pricePaisa).toBe(52000);
    expect(entries[0].product?.image).toBe("https://cdn.example.test/db-250.jpg");
    expect(entries[1].unavailable).toBe(true);
    expect(entries[1].unavailableReason).toBe("archived");
    expect(entries[1].product?.name).toBe("Lovely Medium Pickloo");
  });

  it("wishlist: DB-only jar resolves; missing judged only once loaded", () => {
    const catalogue = normaliseCatalogue([
      { id: "new-jar", slug: "new-jar-slug", name: "New Jar", weightGrams: 750,
        pricePaisa: 140000, image: "https://cdn.example.test/new.jpg", stock: 4 },
    ]);
    if (!catalogue) throw new Error("payload should normalise");
    const [entry] = wishlistEntries(catalogue, ["new-jar"], true);
    expect(entry.unavailable).toBe(false);
    expect(entry.product?.slug).toBe("new-jar-slug");
    // Before the catalogue lands a DB-only id is unresolved, not "gone".
    expect(wishlistEntries(PRODUCTS, ["new-jar"], false)).toEqual([]);
    // Static fallback still resolves known jars before the fetch lands.
    const [fallback] = wishlistEntries(PRODUCTS, [SMALL], false);
    expect(fallback.unavailable).toBe(false);
    expect(fallback.product?.pricePaisa).toBe(47500);
  });

  it("wishlist: missing known jar keeps static name, unknown id has no product", () => {
    const entries = wishlistEntries(
      liveCatalogue(),
      ["hot-large-pickloo-1000g", "beast-very-large-pickloo-2000g", SMALL, SMALL],
      true,
    );
    // Order preserved, duplicate saved ids collapse to one card.
    expect(entries.map((e) => e.productId)).toEqual([
      "hot-large-pickloo-1000g", "beast-very-large-pickloo-2000g", SMALL,
    ]);
    expect(entries[0].unavailableReason).toBe("missing");
    expect(entries[0].product?.name).toBe("Hot Large Pickloo");
    expect(entries[1].unavailableReason).toBe("missing");
    expect(entries[1].product).toBeNull();
  });

  it("cart line carries DB slug/image/category for drawer + cart page", () => {
    const catalogue = normaliseCatalogue([
      { id: "new-jar", slug: "new-jar-slug", name: "New Jar", weightGrams: 750,
        pricePaisa: 140000, category: "specials",
        image: "https://cdn.example.test/new.jpg", imageAlt: "New jar photo", stock: 4 },
    ]);
    if (!catalogue) throw new Error("payload should normalise");
    const [line] = cartLines([{ productId: "new-jar", quantity: 1 }], catalogue);
    expect(line.slug).toBe("new-jar-slug");
    expect(line.image).toBe("https://cdn.example.test/new.jpg");
    expect(line.imageAlt).toBe("New jar photo");
    expect(line.category).toBe("specials");
  });
});

describe("product page resolution", () => {
  it("DB product by slug wins over the static fallback", () => {
    const resolved = resolveCatalogueProduct(liveCatalogue(), SMALL,
      { fromDb: true, degraded: false });
    expect(resolved.kind).toBe("found");
    if (resolved.kind === "found") expect(resolved.product.pricePaisa).toBe(52000);
  });

  it("archived-flagged product resolves as archived (redirect /shop)", () => {
    expect(resolveCatalogueProduct(liveCatalogue(), MEDIUM,
      { fromDb: true, degraded: false }).kind).toBe("archived");
  });

  it("known jar missing from authoritative DB catalogue is archived, not resurrected", () => {
    expect(resolveCatalogueProduct(liveCatalogue(), "hot-large-pickloo-1000g",
      { fromDb: true, degraded: false }).kind).toBe("archived");
  });

  it("unknown slug 404s; degraded/no-DB keeps the static fallback page", () => {
    expect(resolveCatalogueProduct(liveCatalogue(), "no-such-jar",
      { fromDb: true, degraded: false }).kind).toBe("not-found");
    const degraded = resolveCatalogueProduct([], SMALL,
      { fromDb: false, degraded: true });
    expect(degraded.kind).toBe("found");
    if (degraded.kind === "found") expect(degraded.product.pricePaisa).toBe(47500);
    expect(resolveCatalogueProduct([], "no-such-jar",
      { fromDb: false, degraded: false }).kind).toBe("not-found");
  });
});

describe("stage 0-1 wiring (source pins)", () => {
  it("store provider exposes the client catalogue and prices cart from it", () => {
    const src = read("src/components/store-provider.tsx");
    expect(src).toContain('fetch("/api/products")');
    expect(src).toContain("normaliseCatalogue(body.products)");
    expect(src).toContain("catalogue,");
    expect(src).toContain("unavailableLines");
    expect(src).toContain("cartLines(cartItems, catalogue)");
    expect(src).toContain("cartSubtotalPaisa(cartItems, catalogue)");
    // Static fallback before the fetch lands / on failure.
    expect(src).toContain("useState<CatalogueProduct[]>(PRODUCTS)");
  });

  it("header search and recently-viewed read the live catalogue, not PRODUCTS", () => {
    const header = read("src/components/header.tsx");
    expect(header).toContain("searchCatalogue(catalogue, query)");
    expect(header).not.toContain("PRODUCTS.filter");
    const recent = read("src/components/recently-viewed.tsx");
    expect(recent).toContain("recentlyViewedProducts(catalogue, viewedIds, currentId)");
    expect(recent).not.toContain("PRODUCTS.find");
  });

  it("product page revalidates, allows DB slugs, redirects archived", () => {
    const page = read("src/app/products/[slug]/page.tsx");
    expect(page).toContain("export const revalidate = 60");
    expect(page).toContain("export const dynamicParams = true");
    expect(page).toContain('getArchivedProductRedirect');
    expect(page).toContain("resolveCatalogueProduct(catalogue, slug");
  });

  it("cart drawer, cart page and wishlist resolve via the provider catalogue", () => {
    const drawer = read("src/components/cart-drawer.tsx");
    expect(drawer).toContain("line.image");
    expect(drawer).not.toContain("getProductById");
    expect(drawer).not.toContain("@/lib/products");
    const cart = read("src/app/cart/page.tsx");
    expect(cart).toContain("line.image");
    expect(cart).toContain("/products/${line.slug}");
    expect(cart).toContain("categoryId: l.category");
    expect(cart).not.toContain("getProductById");
    expect(cart).not.toContain("@/lib/products");
    const wishlist = read("src/app/(clerk)/account/wishlist/page.tsx");
    expect(wishlist).toContain("wishlistEntries(catalogue, wishlist, catalogueLoaded)");
    expect(wishlist).toContain("No longer available");
    expect(wishlist).not.toContain("getProductById");
    expect(wishlist).not.toContain("@/lib/products");
  });

  it("/api/products carries the explicit archived flag", () => {
    expect(read("src/app/api/products/route.ts"))
      .toContain("{ archived: false, isActive: true, ...p }");
  });
});
