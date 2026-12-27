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
  addToCart: (productId: string, quantity?: number, opts?: { openDrawer?: boolean }) => void;
  cartDrawerOpen: boolean;
  closeCartDrawer: () => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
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
      setCartItems((items) => addItem(items, productId, quantity));
      if (opts?.openDrawer !== false) setCartDrawerOpen(true);
    },
    [],
  );
  const closeCartDrawer = useCallback(() => setCartDrawerOpen(false), []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setCartItems((items) => setItemQuantity(items, productId, quantity));
  }, []);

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
    }),
    [cartItems, wishlist, hydrated, addToCart, cartDrawerOpen, closeCartDrawer, updateQuantity, removeFromCart, clearCart, toggleWishlist, isWishlisted, couponCode, setCouponCode],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
