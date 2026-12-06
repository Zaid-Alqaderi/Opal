"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Gift,
  Package,
  Search,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import { AuthModal } from "@/components/auth/AuthModal";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CheckoutModal } from "@/components/checkout/CheckoutModal";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Navbar } from "@/components/layout/Navbar";
import { useOpal } from "@/context/OpalContext";
import { formatPrice } from "@/lib/utils/format";
import type { Order, OrderStatus, Product } from "@/types";

interface OrderTrackClientProps {
  products: Product[];
  initialOrders: Order[];
}

const STEP_INDEX: Record<OrderStatus, number> = {
  pending: 0,
  confirmed: 1,
  shipped: 2,
  delivered: 3,
  cancelled: -1,
};

export function OrderTrackClient({
  products,
  initialOrders,
}: OrderTrackClientProps) {
  const { locale, t, user, setAuthOpen } = useOpal();

  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [lookupOrder, setLookupOrder] = useState<Order | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        orderNumber: orderNumber.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
      });
      const res = await fetch(`/api/orders/track?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupOrder(null);
        setLookupError(data.error || "Order not found.");
      } else {
        setLookupOrder(data.order);
      }
    } catch {
      setLookupError("Network error looking up order.");
    } finally {
      setLoading(false);
    }
  };

  const displayedOrders = lookupOrder
    ? [lookupOrder]
    : user
      ? initialOrders
      : [];

  const renderStatusTimeline = (status: OrderStatus) => {
    if (status === "cancelled") {
      return (
        <div className="inline-flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-[#B42318]">
          <XCircle className="h-4 w-4" />
          <span>{locale === "ar" ? "طلب ملغي" : "Order Cancelled"}</span>
        </div>
      );
    }

    const activeIdx = STEP_INDEX[status];
    const steps = [
      { key: "pending", en: "Placed", ar: "تم الاستلام", icon: Clock },
      { key: "confirmed", en: "Confirmed", ar: "تم التأكيد", icon: ShieldCheck },
      { key: "shipped", en: "Shipped", ar: "تم الشحن", icon: Truck },
      { key: "delivered", en: "Delivered", ar: "تم التوصيل", icon: CheckCircle2 },
    ];

    return (
      <div className="grid grid-cols-4 gap-2 pt-2">
        {steps.map((s, idx) => {
          const done = idx <= activeIdx;
          const Icon = s.icon;
          return (
            <div
              key={s.key}
              className={`rounded-lg border p-2.5 text-center text-[11px] transition-colors ${
                done
                  ? "border-[#08414A] bg-[#08414A] text-[#F7F5EF]"
                  : "border-[#E8E4DC] bg-[#F7F5EF]/50 text-[#5C5A55]"
              }`}
            >
              <Icon
                className={`mx-auto mb-1 h-4 w-4 ${done ? "text-[#D4AF37]" : "text-[#5C5A55]/60"}`}
              />
              <span className="font-semibold">
                {locale === "ar" ? s.ar : s.en}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-dvh flex flex-col ivory-marble-bg">
      <Navbar />

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 space-y-8">
        <div className="space-y-2 text-center">
          <p className="text-xs font-semibold tracking-[0.22em] text-[#B39252] uppercase">
            OPAL CONCIERGE
          </p>
          <h1 className="font-serif-luxury text-3xl sm:text-4xl font-semibold text-[#1F1F1F]">
            {locale === "ar" ? "تتبع طلباتك" : "Track Your Orders"}
          </h1>
          <p className="text-sm text-[#5C5A55]">
            {user
              ? locale === "ar"
                ? "عرض حالة طلباتك المسجلة أو البحث برقم الطلب."
                : "View your registered account orders or search by order reference."
              : locale === "ar"
                ? "أدخل رقم الطلب والبريد الإلكتروني، أو سجّل الدخول لعرض جميع طلباتك."
                : "Enter your order reference and email, or sign in to view all orders in your account."}
          </p>
        </div>

        {/* Lookup Form */}
        <form
          onSubmit={handleLookup}
          className="rounded-xl border border-[#D4AF37]/35 bg-white p-5 sm:p-6 shadow-xs space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="track-num" className="block font-semibold uppercase mb-1">
                {locale === "ar" ? "رقم الطلب" : "Order Reference"} *
              </label>
              <input
                id="track-num"
                type="text"
                required
                placeholder="OPL-2026-123456"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                className="w-full rounded-lg border border-[#D4AF37]/50 px-3 py-2.5 text-sm"
              />
            </div>

            {!user && (
              <div>
                <label htmlFor="track-email" className="block font-semibold uppercase mb-1">
                  {locale === "ar" ? "البريد الإلكتروني للمشتري" : "Buyer Email"} *
                </label>
                <input
                  id="track-email"
                  type="email"
                  required
                  placeholder="client@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#D4AF37]/50 px-3 py-2.5 text-sm"
                />
              </div>
            )}
          </div>

          {lookupError && (
            <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-[#B42318]">
              {lookupError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#08414A] px-6 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63] disabled:opacity-60"
            >
              <Search className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>
                {loading
                  ? "..."
                  : locale === "ar"
                    ? "تتبع الطلب"
                    : "Track Order"}
              </span>
            </button>

            <div className="flex items-center gap-3">
              {lookupOrder && (
                <button
                  type="button"
                  onClick={() => setLookupOrder(null)}
                  className="text-[#0E5B63] underline"
                >
                  {locale === "ar" ? "عرض جميع الطلبات" : "Clear search"}
                </button>
              )}
              {!user && (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="font-semibold text-[#B39252] hover:underline"
                >
                  {locale === "ar"
                    ? "تسجيل الدخول لعرض السجل الكامل"
                    : "Sign in to view full order history"}
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Order Cards */}
        {displayedOrders.length === 0 ? (
          user ? (
            <div className="rounded-xl border border-[#E8E4DC] bg-white p-10 text-center space-y-4">
              <Package className="mx-auto h-10 w-10 text-[#B39252]/70" />
              <p className="text-sm text-[#5C5A55]">{t.auth.noOrders}</p>
              <Link
                href="/"
                className="inline-flex bg-[#08414A] px-6 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#F7F5EF] uppercase"
              >
                {t.cart.continueShopping}
              </Link>
            </div>
          ) : null
        ) : (
          <div className="space-y-5">
            {displayedOrders.map((order) => (
              <article
                key={order.id}
                className="rounded-xl border border-[#E8E4DC] bg-white p-6 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E4DC] pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-base text-[#08414A]">
                        {order.order_number}
                      </h2>
                      {order.is_gift === 1 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0E5B63]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0E5B63]">
                          <Gift className="h-3 w-3" />
                          {order.recipient_name}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5C5A55]">
                      {order.created_at?.slice(0, 16).replace("T", " ")} ·{" "}
                      {order.payment_method === "cliq"
                        ? `${t.checkout.cliqOption} (${order.payment_status})`
                        : order.payment_method === "visa"
                          ? `${order.payment_provider?.toUpperCase() || "VISA"} (${order.payment_status})`
                          : t.checkout.codOption}
                    </p>
                  </div>

                  <span className="text-lg font-bold text-[#1F1F1F]">
                    {formatPrice(order.total)}
                  </span>
                </div>

                {renderStatusTimeline(order.status)}

                {order.items && order.items.length > 0 && (
                  <ul className="divide-y divide-[#E8E4DC] pt-2 text-xs">
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={item.image_url}
                            alt={item.product_name_en}
                            className="h-11 w-11 rounded-md border border-[#E8E4DC] object-cover"
                          />
                          <div>
                            <p className="font-semibold text-[#1F1F1F]">
                              {item.brand}{" "}
                              {locale === "ar"
                                ? item.product_name_ar
                                : item.product_name_en}{" "}
                              × {item.quantity}
                            </p>
                            {item.selected_options && (
                              <p className="text-[11px] text-[#5C5A55]">
                                {Object.values(item.selected_options).join(" / ")}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="font-semibold">
                          {formatPrice(item.unit_price * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        )}
      </main>

      <footer className="bg-[#052E35] text-[#E8E4DC] border-t border-[#D4AF37]/30 px-6 py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 text-xs">
          <Link
            href="/"
            className="inline-block rounded-lg"
            aria-label={
              locale === "ar"
                ? "الرئيسية — دار أوبال الفاخرة"
                : "OPAL Luxury Maison — Home"
            }
          >
            <BrandLogo surface="dark" size="sm" showWordmark locale={locale} />
          </Link>
          <span className="text-[#E8E4DC]/75">{t.footer.copyright}</span>
        </div>
      </footer>

      <CartDrawer products={products} />
      <AuthModal />
      <CheckoutModal products={products} onOrderSuccess={() => {}} />
    </div>
  );
}
