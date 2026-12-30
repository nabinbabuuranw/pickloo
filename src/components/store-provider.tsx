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
  removeItem,
  setItemQuantity,
  type CartItem,
  type CartLine,
} from "@/lib/cart-logic";
import { purchaseState } from "@/lib/preorder";

const CART_KEY = "pickloo-cart-v1";
const WISHLIST_KEY = "pickloo-wishlist-v1";
const COUPON_KEY = "pickloo-coupon-v1";

interface StoreContextValue {
  cartItems: CartItem[];
  lines: CartLine[];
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
  const [stockById, setStockById] = useState<Record<string, number | null>>({});
  const [lowStockThresholdById, setLowStockThresholdById] =
    useState<Record<string, number>>({});
  const [preorderById, setPreorderById] = useState<
    Record<string, { allowPreorder: boolean; preorderDispatchDate: string | null }>
  >({});

  // Real stock for quantity caps (Prompt 6): DB catalogue via
  // /api/products. Unknown (null/absent) never caps below 99 and
  // never claims availability; the server re-checks at checkout.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/products")
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (cancelled || !body?.fromDb || !Array.isArray(body.products)) return;
        const stock: Record<string, number | null> = {};
        const thresholds: Record<string, number> = {};
        const preorders: Record<string, { allowPreorder: boolean; preorderDispatchDate: string | null }> = {};
        for (const p of body.products) {
          stock[p.id] = p.stock ?? null;
          thresholds[p.id] = p.lowStockThreshold ?? 10;
          preorders[p.id] = {
            allowPreorder: Boolean(p.allowPreorder),
            preorderDispatchDate: p.preorderDispatchDate ?? null,
          };
        }
        setStockById(stock);
        setLowStockThresholdById(thresholds);
        setPreorderById(preorders);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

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
    [stockById, lowStockThresholdById, preorderById, cartItems],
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
      cartItems,
      lines: cartLines(cartItems),
      itemCount: cartItemCount(cartItems),
      subtotalPaisa: cartSubtotalPaisa(cartItems),
      savingsPaisa: cartSavingsPaisa(cartItems),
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
    [cartItems, wishlist, hydrated, cartReadError, addToCart, cartDrawerOpen, closeCartDrawer, updateQuantity, removeFromCart, clearCart, toggleWishlist, isWishlisted, couponCode, setCouponCode, stockById, lowStockThresholdById, preorderById],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
