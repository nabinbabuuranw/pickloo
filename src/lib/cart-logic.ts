import { PRODUCTS, getProductById, getProductBySlug, type Product } from "./products";

/**
 * A catalogue entry as served by /api/products (DB when configured,
 * static code catalogue as fallback). `archived` / `isActive: false`
 * is the coordination flag for a later stage that may include
 * archived rows in the payload: every consumer here already treats
 * such entries as unavailable instead of selling them.
 */
export interface CatalogueProduct extends Product {
  archived?: boolean;
  isActive?: boolean;
}

export function isArchivedProduct(
  product: Product | Pick<CatalogueProduct, "archived" | "isActive">,
): boolean {
  const flagged = product as Pick<CatalogueProduct, "archived" | "isActive">;
  return flagged.archived === true || flagged.isActive === false;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

/**
 * Validate + normalise an untrusted /api/products payload into a
 * client catalogue. Entries missing an id/slug, name, sane price or
 * weight are dropped rather than crashing the storefront; display
 * fields the DB row may omit (image, gallery, category, description,
 * compare-at price) fall back to the matching static product.
 * Returns null when the payload is not a usable catalogue at all
 * (caller keeps the static fallback); an empty array stays empty so
 * an authoritative "everything archived" DB catalogue is honoured.
 */
export function normaliseCatalogue(raw: unknown): CatalogueProduct[] | null {
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const products: CatalogueProduct[] = [];
  for (const entry of raw) {
    const r = asRecord(entry);
    if (!r) continue;
    const slug = nonEmptyString(r.slug) ?? nonEmptyString(r.id);
    const id = nonEmptyString(r.id) ?? slug;
    const name = nonEmptyString(r.name);
    const pricePaisa = finiteNumber(r.pricePaisa);
    const weightGrams = finiteNumber(r.weightGrams);
    if (!slug || !id || !name || pricePaisa === null || pricePaisa < 0 ||
        weightGrams === null || weightGrams <= 0 || seen.has(id)) continue;
    seen.add(id);
    const fallback = getProductBySlug(slug) ?? getProductById(id);
    const gallery = Array.isArray(r.gallery)
      ? r.gallery.flatMap((g) => {
          const item = asRecord(g);
          const src = item ? nonEmptyString(item.src) : null;
          return src ? [{ src, alt: nonEmptyString(item?.alt) ?? name }] : [];
        })
      : [];
    const stock = finiteNumber(r.stock);
    products.push({
      id,
      slug,
      name,
      weightGrams,
      pricePaisa: Math.round(pricePaisa),
      originalPricePaisa: Math.max(
        Math.round(pricePaisa),
        Math.round(finiteNumber(r.originalPricePaisa) ?? fallback?.originalPricePaisa ?? pricePaisa),
      ),
      category: nonEmptyString(r.category) ?? fallback?.category ?? "chicken-pickle",
      description: nonEmptyString(r.description) ?? fallback?.description ?? "",
      image: nonEmptyString(r.image) ?? fallback?.image ?? "",
      imageAlt: nonEmptyString(r.imageAlt) ?? fallback?.imageAlt ?? `${name} ${weightGrams} gm`,
      gallery: gallery.length > 0 ? gallery : fallback?.gallery ?? [],
      stock: r.stock === null ? null : stock,
      lowStockThreshold: finiteNumber(r.lowStockThreshold) ?? fallback?.lowStockThreshold ?? 10,
      allowPreorder: typeof r.allowPreorder === "boolean"
        ? r.allowPreorder : fallback?.allowPreorder,
      preorderDispatchDate: nonEmptyString(r.preorderDispatchDate) ?? null,
      sku: nonEmptyString(r.sku) ?? fallback?.sku,
      food: asRecord(r.food) ? (r.food as Product["food"]) : fallback?.food,
      archived: r.archived === true || r.isActive === false,
      isActive: r.isActive === false ? false : true,
    });
  }
  // A non-empty payload where nothing validated is a broken response,
  // not an empty shop — signal the caller to keep the static fallback.
  if (raw.length > 0 && products.length === 0) return null;
  return products;
}

/** Header search suggestions from the live catalogue (archived hidden). */
export function searchCatalogue(
  catalogue: readonly CatalogueProduct[],
  query: string,
  limit = 5,
): CatalogueProduct[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return catalogue
    .filter((p) => !isArchivedProduct(p))
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        `${p.weightGrams} gm`.includes(q) ||
        `${p.weightGrams}gm`.includes(q) ||
        "chicken pickle".includes(q),
    )
    .slice(0, limit);
}

/** Recently-viewed jars resolved against the live catalogue. */
export function recentlyViewedProducts(
  catalogue: readonly CatalogueProduct[],
  viewedIds: readonly string[],
  currentId: string,
  limit = 3,
): CatalogueProduct[] {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const out: CatalogueProduct[] = [];
  for (const id of viewedIds) {
    if (id === currentId || out.some((p) => p.id === id)) continue;
    const product = byId.get(id);
    if (!product || isArchivedProduct(product)) continue;
    out.push(product);
    if (out.length >= limit) break;
  }
  return out;
}

export interface WishlistEntry {
  productId: string;
  /**
   * Best known product: the live catalogue entry when present, else
   * (missing from a loaded catalogue) the static fallback so the jar
   * keeps its name/image, else null for an unknown saved id.
   */
  product: CatalogueProduct | null;
  /** True when the catalogue no longer sells this jar. */
  unavailable: boolean;
  unavailableReason: "archived" | "missing" | null;
}

/**
 * Wishlist ids resolved against the live catalogue from the store
 * provider (DB name/price/image/slug/stock; the static fallback
 * catalogue before /api/products lands, so known jars render at once
 * and swap live). Unlike recently-viewed, a saved jar never silently
 * vanishes: archived/missing entries stay visible as unavailable
 * (Remove only, never addable at a stale static price), mirroring
 * unavailableCartLines. Missing is only judged once the catalogue
 * has loaded — before that a DB-only jar is simply not resolved yet,
 * not falsely declared gone.
 */
export function wishlistEntries(
  catalogue: readonly CatalogueProduct[],
  wishlistIds: readonly string[],
  catalogueLoaded: boolean,
): WishlistEntry[] {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const entries: WishlistEntry[] = [];
  for (const id of wishlistIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const product = byId.get(id);
    if (product && !isArchivedProduct(product)) {
      entries.push({ productId: id, product, unavailable: false, unavailableReason: null });
    } else if (product) {
      entries.push({ productId: id, product, unavailable: true, unavailableReason: "archived" });
    } else if (catalogueLoaded) {
      entries.push({
        productId: id,
        product: getProductById(id) ?? null,
        unavailable: true,
        unavailableReason: "missing",
      });
    }
    // Not loaded + not in the static fallback: unresolved yet, omit
    // rather than claiming the saved jar is unavailable or gone.
  }
  return entries;
}

export type ProductPageResolution =
  | { kind: "found"; product: CatalogueProduct }
  | { kind: "archived" }
  | { kind: "not-found" };

/**
 * Product-page resolution against the server catalogue.
 * - Live DB product by slug wins; an archived-flagged entry redirects.
 * - Authoritative DB catalogue (fromDb, not degraded) missing a known
 *   static slug means that jar was archived/removed in the DB, so it
 *   must not resurrect from the static fallback — redirect to /shop.
 *   (A DB-only slug archived before any archived flag is emitted is
 *   indistinguishable from a typo URL and stays a 404 for now.)
 * - No DB / degraded: static fallback keeps the page up, bannered by
 *   the caller; unknown slugs are a plain 404.
 */
export function resolveCatalogueProduct(
  catalogue: readonly CatalogueProduct[],
  slug: string,
  opts: { fromDb: boolean; degraded: boolean },
): ProductPageResolution {
  const product = catalogue.find((p) => p.slug === slug);
  if (product)
    return isArchivedProduct(product)
      ? { kind: "archived" }
      : { kind: "found", product };
  if (opts.fromDb && !opts.degraded)
    return getProductBySlug(slug) ? { kind: "archived" } : { kind: "not-found" };
  const fallback = getProductBySlug(slug);
  return fallback ? { kind: "found", product: fallback } : { kind: "not-found" };
}

export interface CartItem {
  productId: string;
  quantity: number;
  /**
   * Pre-order snapshot at add time (display/tagging only — the
   * server re-decides pre-order status from the locked product row
   * at checkout, so a stale flag can never create a fake pre-order).
   */
  preorder?: boolean;
  preorderDispatchDate?: string | null;
}

export const MAX_QUANTITY_PER_ITEM = 99;

export function clampQuantity(
  quantity: number, maxQuantity: number = MAX_QUANTITY_PER_ITEM,
): number {
  const cap = Math.max(0, Math.min(MAX_QUANTITY_PER_ITEM, Math.floor(maxQuantity)));
  if (!Number.isFinite(quantity)) return Math.min(1, cap);
  return Math.min(cap, Math.max(1, Math.floor(quantity)));
}

/** Pure cart operations — unit-tested in tests/cart.test.ts. */
/**
 * Add to cart, capped at maxQuantity when real stock is counted
 * (Prompt 6). maxQuantity 0 (out of stock) adds nothing.
 */
export function addItem(
  items: CartItem[], productId: string, quantity = 1,
  maxQuantity: number = MAX_QUANTITY_PER_ITEM,
  snapshot?: { preorder?: boolean; preorderDispatchDate?: string | null },
): CartItem[] {
  if (maxQuantity <= 0) return items;
  const existing = items.find((i) => i.productId === productId);
  if (existing) {
    return items.map((i) =>
      i.productId === productId
        ? {
            ...i,
            quantity: clampQuantity(i.quantity + quantity, maxQuantity),
            ...(snapshot
              ? { preorder: Boolean(snapshot.preorder),
                  preorderDispatchDate: snapshot.preorderDispatchDate ?? null }
              : {}),
          }
        : i,
    );
  }
  return [...items, {
    productId,
    quantity: clampQuantity(quantity, maxQuantity),
    ...(snapshot
      ? { preorder: Boolean(snapshot.preorder),
          preorderDispatchDate: snapshot.preorderDispatchDate ?? null }
      : {}),
  }];
}

export function setItemQuantity(
  items: CartItem[], productId: string, quantity: number,
  maxQuantity: number = MAX_QUANTITY_PER_ITEM,
): CartItem[] {
  if (quantity <= 0 || maxQuantity <= 0)
    return items.filter((i) => i.productId !== productId);
  return items.map((i) =>
    i.productId === productId
      ? { ...i, quantity: clampQuantity(quantity, maxQuantity) } : i,
  );
}

export function removeItem(items: CartItem[], productId: string): CartItem[] {
  return items.filter((i) => i.productId !== productId);
}

export interface CartLine {
  productId: string;
  slug: string;
  name: string;
  weightGrams: number;
  /** Live catalogue image (DB override wins over the static packshot). */
  image: string;
  imageAlt: string;
  category: string;
  unitPricePaisa: number;
  quantity: number;
  lineTotalPaisa: number;
  isPreorder: boolean;
  preorderDispatchDate: string | null;
  /** True only on lines from unavailableCartLines (never in cartLines). */
  unavailable: boolean;
  unavailableReason: "archived" | "missing" | null;
}

function toLine(
  item: CartItem,
  product: CatalogueProduct,
  unavailableReason: CartLine["unavailableReason"],
): CartLine {
  return {
    productId: product.id,
    slug: product.slug,
    name: product.name,
    weightGrams: product.weightGrams,
    image: product.image,
    imageAlt: product.imageAlt,
    category: product.category,
    unitPricePaisa: product.pricePaisa,
    quantity: item.quantity,
    // Unavailable jars never contribute to any total.
    lineTotalPaisa: unavailableReason ? 0 : product.pricePaisa * item.quantity,
    isPreorder: Boolean(item.preorder),
    preorderDispatchDate: item.preorderDispatchDate ?? null,
    unavailable: unavailableReason !== null,
    unavailableReason,
  };
}

/**
 * Purchasable cart lines priced/named/imaged from the given catalogue
 * (live DB catalogue in the store provider, static fallback before it
 * loads or when the fetch fails). Archived/missing items are excluded
 * here so subtotal, count and checkout only ever see buyable jars —
 * they surface separately via unavailableCartLines, never silently
 * priced from stale static data and never crashing the cart.
 */
export function cartLines(
  items: CartItem[],
  catalogue: readonly CatalogueProduct[] = PRODUCTS,
): CartLine[] {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const lines: CartLine[] = [];
  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product || isArchivedProduct(product)) continue;
    lines.push(toLine(item, product, null));
  }
  return lines;
}

/**
 * Cart items the catalogue no longer sells (archived in the DB or
 * missing entirely, e.g. stale localStorage). Kept visible with the
 * best known name/image (catalogue entry, else static fallback, else
 * the raw id) and a zero line total, so the UI can say honestly that
 * the jar is unavailable and offer removal instead of the item
 * silently vanishing or checking out at a stale price.
 */
export function unavailableCartLines(
  items: CartItem[],
  catalogue: readonly CatalogueProduct[] = PRODUCTS,
): CartLine[] {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const lines: CartLine[] = [];
  for (const item of items) {
    const product = byId.get(item.productId);
    if (product && !isArchivedProduct(product)) continue;
    const known = product ?? getProductById(item.productId);
    lines.push(
      known
        ? toLine(item, known, product ? "archived" : "missing")
        : {
            productId: item.productId,
            slug: item.productId,
            name: item.productId,
            weightGrams: 0,
            image: "",
            imageAlt: "",
            category: "",
            unitPricePaisa: 0,
            quantity: item.quantity,
            lineTotalPaisa: 0,
            isPreorder: Boolean(item.preorder),
            preorderDispatchDate: item.preorderDispatchDate ?? null,
            unavailable: true,
            unavailableReason: "missing",
          },
    );
  }
  return lines;
}

export function cartSubtotalPaisa(
  items: CartItem[],
  catalogue: readonly CatalogueProduct[] = PRODUCTS,
): number {
  return cartLines(items, catalogue).reduce(
    (sum, line) => sum + line.lineTotalPaisa, 0);
}

export function cartItemCount(
  items: CartItem[],
  catalogue: readonly CatalogueProduct[] = PRODUCTS,
): number {
  return cartLines(items, catalogue).reduce(
    (sum, line) => sum + line.quantity, 0);
}

/** Savings vs. the catalogue compare-at prices, in paisa. */
export function cartSavingsPaisa(
  items: CartItem[],
  catalogue: readonly CatalogueProduct[] = PRODUCTS,
): number {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  let savings = 0;
  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product || isArchivedProduct(product)) continue;
    savings += Math.max(0, product.originalPricePaisa - product.pricePaisa) * item.quantity;
  }
  return savings;
}
