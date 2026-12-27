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
import { maxQuantityForStock } from "@/lib/stock";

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
  /** Opens the cart drawer unless opts.openDrawer is false (Buy Now). */
  addToCart: (productId: string, quantity?: number, opts?: { openDrawer?: boolean }) => { ok: boolean; added: number; message?: string };
  cartDrawerOpen: boolean;
  closeCartDrawer: () => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  /** Real counted stock by product id (null = not counted/unknown). */
  stockById: Record<string, number | null>;
  lowStockThresholdById: Record<string, number>;
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  couponCode: string;
  setCouponCode: (code: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [couponCode, setCouponCodeState] = useState("");
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [stockById, setStockById] = useState<Record<string, number | null>>({});
  const [lowStockThresholdById, setLowStockThresholdById] =
    useState<Record<string, number>>({});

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
        for (const p of body.products) {
          stock[p.id] = p.stock ?? null;
          thresholds[p.id] = p.lowStockThreshold ?? 10;
        }
        setStockById(stock);
        setLowStockThresholdById(thresholds);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setCartItems(loadJson<CartItem[]>(CART_KEY, []));
    setWishlist(loadJson<string[]>(WISHLIST_KEY, []));
    setCouponCodeState(loadJson<string>(COUPON_KEY, ""));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) window.localStorage.setItem(CART_KEY, JSON.stringify(cartItems));
  }, [cartItems, hydrated]);

  useEffect(() => {
    if (hydrated) window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
  }, [wishlist, hydrated]);

  const addToCart = useCallback(
    (productId: string, quantity = 1, opts?: { openDrawer?: boolean }) => {
      const stock = stockById[productId];
      const max = maxQuantityForStock(stock);
      const current = cartItems.find((i) => i.productId === productId)?.quantity ?? 0;
      if (max <= 0)
        return { ok: false, added: 0, message: "Out of stock — this jar cannot be added right now." };
      const added = Math.max(0, Math.min(quantity, max - current));
      if (added <= 0)
        return { ok: false, added: 0, message: stock == null
          ? `Limit ${max} per order while availability is being confirmed — your cart already has ${current}.`
          : `Only ${max} in stock — your cart already has ${current}.` };
      setCartItems((items) => addItem(items, productId, added, max));
      if (opts?.openDrawer !== false) setCartDrawerOpen(true);
      return added < quantity
        ? { ok: true, added, message: stock == null
            ? `Added ${added} — limit ${max} per order while availability is being confirmed.`
            : `Added ${added} — only ${max} in stock.` }
        : { ok: true, added };
    },
    [stockById, cartItems],
  );
  const closeCartDrawer = useCallback(() => setCartDrawerOpen(false), []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    const max = maxQuantityForStock(stockById[productId]);
    setCartItems((items) => setItemQuantity(items, productId, quantity, max));
  }, [stockById]);

  const removeFromCart = useCallback((productId: string) => {
    setCartItems((items) => removeItem(items, productId));
  }, []);

  const clearCart = useCallback(() => setCartItems([]), []);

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
    }),
    [cartItems, wishlist, hydrated, addToCart, cartDrawerOpen, closeCartDrawer, updateQuantity, removeFromCart, clearCart, toggleWishlist, isWishlisted, couponCode, setCouponCode, stockById, lowStockThresholdById],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
