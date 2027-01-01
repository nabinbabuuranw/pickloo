"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  addItem,
  cartItemCount,
  cartLines,
  cartSavingsPaisa,
  cartSubtotalPaisa,
  isArchivedProduct,
  normaliseCatalogue,
  removeItem,
  setItemQuantity,
  unavailableCartLines,
  type CartItem,
  type CartLine,
  type CatalogueProduct,
} from "@/lib/cart-logic";
import { PRODUCTS } from "@/lib/products";
import { purchaseState } from "@/lib/preorder";

const CART_KEY = "pickloo-cart-v1";
const WISHLIST_KEY = "pickloo-wishlist-v1";
const COUPON_KEY = "pickloo-coupon-v1";

interface StoreContextValue {
  /**
   * Client catalogue: live DB products from /api/products once loaded,
   * static code catalogue before that / on fetch failure. Archived
   * entries (when the payload carries them) stay flagged here;
   * consumers must hide/refuse them via isArchivedProduct.
   */
  catalogue: CatalogueProduct[];
  /** True when `catalogue` came from the DB (authoritative). */
  catalogueFromDb: boolean;
  /** True when the DB catalogue failed and a fallback is being served. */
  catalogueDegraded: boolean;
  /** True once a usable /api/products response has landed. */
  catalogueLoaded: boolean;
  cartItems: CartItem[];
  /** Purchasable lines only, priced/named/imaged from `catalogue`. */
  lines: CartLine[];
  /**
   * Cart items the catalogue no longer sells (archived/missing).
   * Excluded from lines/subtotal/count/checkout; render these with an
   * unavailable notice + Remove instead of dropping them silently.
   */
  unavailableLines: CartLine[];
  itemCount: number;
  subtotalPaisa: number;
  savingsPaisa: number;
  wishlist: string[];
  hydrated: boolean;
  /** Saved cart could not be read (corrupt/blocked storage). */
  cartReadError: boolean;
  /** Opens the cart drawer unless opts.openDrawer is false (Buy Now). */
  addToCart: (productId: string, quantity?: number, opts?: {
    openDrawer?: boolean;
    /** Display snapshot from the button's live purchase state. */
    preorder?: boolean;
    preorderDispatchDate?: string | null;
    maxQuantity?: number;
  }) => { ok: boolean; added: number; message?: string };
  cartDrawerOpen: boolean;
  closeCartDrawer: () => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  /** Real counted stock by product id (null = not counted/unknown). */
  stockById: Record<string, number | null>;
  lowStockThresholdById: Record<string, number>;
  preorderById: Record<string, { allowPreorder: boolean; preorderDispatchDate: string | null }>;
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  couponCode: string;
  setCouponCode: (code: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadJson<T>(key: string, fallback: T): { value: T; error: boolean } {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { value: fallback, error: false };
    const value = JSON.parse(raw) as T;
    if (Array.isArray(fallback) && !Array.isArray(value)) return { value: fallback, error: true };
    return { value, error: false };
  } catch {
    return { value: fallback, error: true };
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [cartReadError, setCartReadError] = useState(false);
  const [couponCode, setCouponCodeState] = useState("");
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  // Static fallback until /api/products answers (and if it never does):
  // cart/search/recently-viewed keep working, priced from code data,
  // and swap to live DB price/name/image when the catalogue lands.
  const [catalogue, setCatalogue] = useState<CatalogueProduct[]>(PRODUCTS);
  const [catalogueFromDb, setCatalogueFromDb] = useState(false);
  const [catalogueDegraded, setCatalogueDegraded] = useState(false);
  const [catalogueLoaded, setCatalogueLoaded] = useState(false);

  // Client catalogue (stages 0-1): DB products via /api/products drive
  // cart lines/subtotal, header search, recently-viewed, stock caps
  // and pre-order state. A failed/invalid response keeps the static
  // fallback; an authoritative empty DB catalogue (all archived) is
  // honoured so nothing stale stays buyable. Unknown stock
  // (null/absent) never claims availability; server re-checks.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/products")
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (cancelled || !body) return;
        const products = normaliseCatalogue(body.products);
        if (!products) return;
        if (products.length === 0 && !body.fromDb) return;
        setCatalogue(products);
        setCatalogueFromDb(Boolean(body.fromDb));
        setCatalogueDegraded(Boolean(body.degraded));
        setCatalogueLoaded(true);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const { stockById, lowStockThresholdById, preorderById } = useMemo(() => {
    const stock: Record<string, number | null> = {};
    const thresholds: Record<string, number> = {};
    const preorders: Record<string, { allowPreorder: boolean; preorderDispatchDate: string | null }> = {};
    for (const p of catalogue) {
      stock[p.id] = p.stock ?? null;
      thresholds[p.id] = p.lowStockThreshold ?? 10;
      preorders[p.id] = {
        allowPreorder: Boolean(p.allowPreorder),
        preorderDispatchDate: p.preorderDispatchDate ?? null,
      };
    }
    return { stockById: stock, lowStockThresholdById: thresholds, preorderById: preorders };
  }, [catalogue]);

  useEffect(() => {
    const cart = loadJson<CartItem[]>(CART_KEY, []);
    setCartItems(cart.value);
    setCartReadError(cart.error);
    setWishlist(loadJson<string[]>(WISHLIST_KEY, []).value);
    setCouponCodeState(loadJson<string>(COUPON_KEY, "").value);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated && !cartReadError) window.localStorage.setItem(CART_KEY, JSON.stringify(cartItems));
  }, [cartItems, hydrated, cartReadError]);

  useEffect(() => {
    if (hydrated) window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
  }, [wishlist, hydrated]);

  const addToCart = useCallback(
    (productId: string, quantity = 1, opts?: {
      openDrawer?: boolean; preorder?: boolean;
      preorderDispatchDate?: string | null; maxQuantity?: number;
    }) => {
      // Authoritative DB catalogue: an archived/missing jar (e.g. from
      // a stale tab or recently-viewed entry) is refused honestly
      // instead of entering the cart at a stale static price. Before
      // the catalogue loads / on static fallback the server re-check
      // at checkout remains the guard.
      if (catalogueFromDb) {
        const entry = catalogue.find((p) => p.id === productId);
        if (!entry || isArchivedProduct(entry))
          return { ok: false, added: 0, message: "This jar is no longer available — please choose another size from the shop." };
      }
      const stock = stockById[productId];
      const live = preorderById[productId];
      const purchase = purchaseState({
        stock: stock ?? null,
        lowStockThreshold: lowStockThresholdById[productId],
        allowPreorder: opts?.preorder ?? live?.allowPreorder,
        preorderDispatchDate: opts?.preorderDispatchDate ?? live?.preorderDispatchDate,
      });
      // Out of stock + pre-order enabled morphs to an enabled
      // Pre-order (cap 10); the snapshot tag is display-only, the
      // server re-decides at checkout.
      const isPreorder = opts?.preorder ?? purchase.isPreorder;
      const max = opts?.maxQuantity ?? purchase.maxQuantity;
      const current = cartItems.find((i) => i.productId === productId)?.quantity ?? 0;
      if (max <= 0)
        return { ok: false, added: 0, message: "Out of stock — this jar cannot be added right now." };
      const added = Math.max(0, Math.min(quantity, max - current));
      if (added <= 0)
        return { ok: false, added: 0, message: isPreorder
          ? `Limit ${max} per pre-order — your cart already has ${current}.`
          : stock == null
            ? `Limit ${max} per order while availability is being confirmed — your cart already has ${current}.`
            : `Only ${max} in stock — your cart already has ${current}.` };
      setCartReadError(false);
    setCartItems((items) => addItem(items, productId, added, max, {
        preorder: isPreorder,
        preorderDispatchDate: opts?.preorderDispatchDate ?? live?.preorderDispatchDate ?? null,
      }));
      if (opts?.openDrawer !== false) setCartDrawerOpen(true);
      return added < quantity
        ? { ok: true, added, message: isPreorder
            ? `Added ${added} — limit ${max} per pre-order.`
            : stock == null
              ? `Added ${added} — limit ${max} per order while availability is being confirmed.`
              : `Added ${added} — only ${max} in stock.` }
        : { ok: true, added };
    },
    [catalogue, catalogueFromDb, stockById, lowStockThresholdById, preorderById, cartItems],
  );
  const closeCartDrawer = useCallback(() => setCartDrawerOpen(false), []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    const line = cartItems.find((i) => i.productId === productId);
    const purchase = purchaseState({
      stock: stockById[productId] ?? null,
      lowStockThreshold: lowStockThresholdById[productId],
      allowPreorder: line?.preorder ?? preorderById[productId]?.allowPreorder,
      preorderDispatchDate: preorderById[productId]?.preorderDispatchDate,
    });
    setCartItems((items) =>
      setItemQuantity(items, productId, quantity, purchase.maxQuantity));
  }, [stockById, lowStockThresholdById, preorderById, cartItems]);

  const removeFromCart = useCallback((productId: string) => {
    setCartItems((items) => removeItem(items, productId));
  }, []);

  const clearCart = useCallback(() => { setCartReadError(false); setCartItems([]); }, []);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlist((list) =>
      list.includes(productId) ? list.filter((id) => id !== productId) : [...list, productId],
    );
  }, []);

  const isWishlisted = useCallback(
    (productId: string) => wishlist.includes(productId),
    [wishlist],
  );

  const setCouponCode = useCallback((code: string) => {
    setCouponCodeState(code);
    try { window.localStorage.setItem(COUPON_KEY, JSON.stringify(code)); } catch { /* ignore */ }
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      catalogue,
      catalogueFromDb,
      catalogueDegraded,
      catalogueLoaded,
      cartItems,
      lines: cartLines(cartItems, catalogue),
      // Only once the catalogue has loaded: before that a DB-only jar
      // would flash as "unavailable" against the static fallback.
      unavailableLines: catalogueLoaded
        ? unavailableCartLines(cartItems, catalogue)
        : [],
      itemCount: cartItemCount(cartItems, catalogue),
      subtotalPaisa: cartSubtotalPaisa(cartItems, catalogue),
      savingsPaisa: cartSavingsPaisa(cartItems, catalogue),
      wishlist,
      hydrated,
      cartReadError,
      addToCart,
      cartDrawerOpen,
      closeCartDrawer,
      updateQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isWishlisted,
      couponCode,
      setCouponCode,
      stockById,
      lowStockThresholdById,
      preorderById,
    }),
    [catalogue, catalogueFromDb, catalogueDegraded, catalogueLoaded, cartItems, wishlist, hydrated, cartReadError, addToCart, cartDrawerOpen, closeCartDrawer, updateQuantity, removeFromCart, clearCart, toggleWishlist, isWishlisted, couponCode, setCouponCode, stockById, lowStockThresholdById, preorderById],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
