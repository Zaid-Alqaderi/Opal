"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { dict } from "@/i18n";
import type {
  CartItem,
  Locale,
  LoyaltyTransaction,
  Order,
  Product,
  PublicUser,
} from "@/types";

interface OpalContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  toggleLocale: () => void;
  t: (typeof dict)["en"] | (typeof dict)["ar"];
  user: PublicUser | null;
  orders: Order[];
  loyaltyTransactions: LoyaltyTransaction[];
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  cart: CartItem[];
  addToCart: (
    product: Product,
    qty?: number,
    selectedOptions?: Record<string, string>
  ) => void;
  updateCartQty: (productId: number, qty: number) => void;
  removeFromCart: (productId: number) => void;
  clearCart: () => void;
  wishlist: number[];
  toggleWishlist: (productId: number) => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  authOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  checkoutOpen: boolean;
  setCheckoutOpen: (open: boolean) => void;
  giftIntent: boolean;
  setGiftIntent: (isGift: boolean) => void;
  startGiftForProduct: (product: Product) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (p: Product | null) => void;
  toast: string | null;
  showToast: (msg: string) => void;
}

const OpalContext = createContext<OpalContextValue | null>(null);

const CART_STORAGE_KEY = "opal_cart_v1";
const WISHLIST_STORAGE_KEY = "opal_wishlist_v1";
const LOCALE_STORAGE_KEY = "opal_locale_v1";

export function OpalProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [user, setUser] = useState<PublicUser | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loyaltyTransactions, setLoyaltyTransactions] = useState<
    LoyaltyTransaction[]
  >([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [giftIntent, setGiftIntent] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(
    null
  );
  const [toast, setToast] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const setLocale = useCallback((loc: Locale) => {
    setLocaleState(loc);
    if (typeof window !== "undefined") {
      localStorage.setItem(LOCALE_STORAGE_KEY, loc);
      document.documentElement.lang = loc;
      document.documentElement.dir = loc === "ar" ? "rtl" : "ltr";
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === "en" ? "ar" : "en");
  }, [locale, setLocale]);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setUser(data.user ?? null);
      setOrders(data.orders ?? []);
      setLoyaltyTransactions(data.loyaltyTransactions ?? []);
    } catch {
      // ignore network glitches
    }
  }, []);

  useEffect(() => {
    try {
      const savedLocale = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (savedLocale === "ar" || savedLocale === "en") {
        setLocaleState(savedLocale);
        document.documentElement.lang = savedLocale;
        document.documentElement.dir = savedLocale === "ar" ? "rtl" : "ltr";
      }
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) setCart(JSON.parse(savedCart));
      const savedWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (savedWish) setWishlist(JSON.parse(savedWish));
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
    refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
  }, [wishlist, hydrated]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setOrders([]);
    setLoyaltyTransactions([]);
    showToast(locale === "ar" ? "تم تسجيل الخروج" : "Signed out");
  }, [locale, showToast]);

  const addToCart = useCallback(
    (
      product: Product,
      qty = 1,
      selectedOptions?: Record<string, string>
    ) => {
      if (product.stock <= 0) return;
      const optionsKey = selectedOptions
        ? JSON.stringify(Object.entries(selectedOptions).sort())
        : "";
      setCart((prev) => {
        const existing = prev.find((item) => {
          const itemKey = item.selectedOptions
            ? JSON.stringify(Object.entries(item.selectedOptions).sort())
            : "";
          return item.productId === product.id && itemKey === optionsKey;
        });
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + qty);
          return prev.map((item) =>
            item === existing ? { ...item, quantity: nextQty } : item
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            quantity: Math.min(product.stock, qty),
            ...(selectedOptions && Object.keys(selectedOptions).length > 0
              ? { selectedOptions }
              : {}),
          },
        ];
      });
      setCartOpen(true);
      const label = locale === "ar" ? product.name_ar : product.name_en;
      showToast(
        locale === "ar"
          ? `تمت إضافة ${label} إلى الحقيبة`
          : `Added ${product.brand} ${label} to bag`
      );
    },
    [locale, showToast]
  );

  const updateCartQty = useCallback((productId: number, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, quantity: qty } : item
      )
    );
  }, []);

  const removeFromCart = useCallback((productId: number) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    (productId: number) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        showToast(
          exists
            ? locale === "ar"
              ? "تمت الإزالة من المفضلة"
              : "Removed from wishlist"
            : locale === "ar"
              ? "تمت الإضافة إلى المفضلة"
              : "Saved to wishlist"
        );
        return exists
          ? prev.filter((id) => id !== productId)
          : [...prev, productId];
      });
    },
    [locale, showToast]
  );

  const startGiftForProduct = useCallback(
    (product: Product) => {
      if (product.stock <= 0) return;
      setCart((prev) => {
        const existing = prev.find((item) => item.productId === product.id);
        if (existing) {
          return prev.map((item) =>
            item.productId === product.id
              ? { ...item, quantity: Math.min(product.stock, item.quantity + 1) }
              : item
          );
        }
        return [...prev, { productId: product.id, quantity: 1 }];
      });
      setGiftIntent(true);
      setQuickViewProduct(null);
      setCartOpen(false);
      setCheckoutOpen(true);
    },
    []
  );

  const value = useMemo<OpalContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      t: dict[locale],
      user,
      orders,
      loyaltyTransactions,
      refreshSession,
      logout,
      cart,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      wishlist,
      toggleWishlist,
      cartOpen,
      setCartOpen,
      authOpen,
      setAuthOpen,
      checkoutOpen,
      setCheckoutOpen,
      giftIntent,
      setGiftIntent,
      startGiftForProduct,
      quickViewProduct,
      setQuickViewProduct,
      toast,
      showToast,
    }),
    [
      locale,
      setLocale,
      toggleLocale,
      user,
      orders,
      loyaltyTransactions,
      refreshSession,
      logout,
      cart,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      wishlist,
      toggleWishlist,
      cartOpen,
      authOpen,
      checkoutOpen,
      giftIntent,
      startGiftForProduct,
      quickViewProduct,
      toast,
      showToast,
    ]
  );

  return (
    <OpalContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 inset-e-5 z-50 rounded-sm border border-[#D4AF37]/50 bg-[#08414A] px-5 py-3 text-sm text-[#F7F5EF] shadow-xl transition-all"
        >
          <span className="inline-block me-2 text-[#D4AF37]">✦</span>
          {toast}
        </div>
      )}
    </OpalContext.Provider>
  );
}

export function useOpal() {
  const ctx = useContext(OpalContext);
  if (!ctx) {
    throw new Error("useOpal must be used within OpalProvider");
  }
  return ctx;
}

export function useOptionalOpal() {
  return useContext(OpalContext);
}
