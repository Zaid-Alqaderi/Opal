"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Gift,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { WELCOME_BONUS_POINTS } from "@/constants/loyalty";
import { useOpal } from "@/context/OpalContext";
import { formatPrice } from "@/lib/utils/format";
import type { Order } from "@/types";

interface CheckoutResultClientProps {
  initialOrder: Order | null;
}

export function CheckoutResultClient({
  initialOrder,
}: CheckoutResultClientProps) {
  const { locale, t, user, refreshSession, showToast } = useOpal();
  const [order, setOrder] = useState<Order | null>(initialOrder);
  const [claimPassword, setClaimPassword] = useState("");
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimedMsg, setClaimedMsg] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  // If gateway callback hasn't settled yet, poll briefly
  useEffect(() => {
    if (!order || order.payment_status !== "awaiting_payment") return;
    let attempts = 0;
    const timer = setInterval(async () => {
      attempts += 1;
      try {
        const res = await fetch(
          `/api/orders?orderNumber=${encodeURIComponent(order.order_number)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          if (data.order) {
            setOrder(data.order);
            if (data.order.payment_status !== "awaiting_payment") {
              refreshSession();
              clearInterval(timer);
            }
          }
        }
      } catch {
        // ignore transient network errors
      }
      if (attempts >= 5) clearInterval(timer);
    }, 2000);
    return () => clearInterval(timer);
  }, [order, refreshSession]);

  useEffect(() => {
    if (order?.payment_status === "paid") {
      refreshSession();
    }
  }, [order?.payment_status, refreshSession]);

  const handleClaimGuestPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setClaimLoading(true);
    setClaimError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: order.customer_name,
          email: order.customer_email,
          password: claimPassword,
          claimOrderNumber: order.order_number,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setClaimError(data.error || "Could not create account.");
        return;
      }
      await refreshSession();
      const totalCredited = (data.claimedOrderPts || 0) + WELCOME_BONUS_POINTS;
      const msg = t.checkout.claimedDone.replace("{pts}", String(totalCredited));
      setClaimedMsg(msg);
      showToast(msg);
    } catch {
      setClaimError("Network error claiming points.");
    } finally {
      setClaimLoading(false);
    }
  };

  if (!order) {
    return (
      <div className="min-h-dvh ivory-marble-bg flex flex-col items-center justify-center px-6 text-center space-y-5">
        <BrandLogo surface="light" size="xl" priority locale={locale} />
        <h1 className="font-serif-luxury text-3xl font-semibold text-[#1F1F1F]">
          {locale === "ar" ? "الطلب غير موجود" : "Order Not Found"}
        </h1>
        <Link
          href="/"
          className="bg-[#08414A] px-6 py-3 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63]"
        >
          {t.cart.continueShopping}
        </Link>
      </div>
    );
  }

  const isPaid =
    order.payment_status === "paid" || order.payment_status === "cod_pending";
  const isAwaiting = order.payment_status === "awaiting_payment";
  const isFailed =
    order.payment_status === "failed" || order.payment_status === "cancelled";

  return (
    <div className="min-h-dvh ivory-marble-bg flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl rounded-xl border border-[#D4AF37]/40 bg-white overflow-hidden shadow-xl">
        <div className="opal-marble-bg px-6 py-5 text-[#F7F5EF] flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-block rounded-lg"
            aria-label={
              locale === "ar"
                ? "الرئيسية — دار أوبال الفاخرة"
                : "OPAL Luxury Maison — Home"
            }
          >
            <BrandLogo
              surface="dark"
              size="sm"
              showWordmark
              priority
              locale={locale}
            />
          </Link>
          <span className="text-xs font-semibold tracking-[0.18em] text-[#D4AF37]">
            {order.order_number}
          </span>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-3">
            {isPaid && (
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#0E5B63]" />
            )}
            {isAwaiting && (
              <Clock className="mx-auto h-12 w-12 text-[#B39252]" />
            )}
            {isFailed &&
              (order.payment_status === "cancelled" ? (
                <XCircle className="mx-auto h-12 w-12 text-[#5C5A55]" />
              ) : (
                <AlertTriangle className="mx-auto h-12 w-12 text-[#B42318]" />
              ))}

            <h1 className="font-serif-luxury text-2xl sm:text-3xl font-semibold text-[#1F1F1F]">
              {isPaid
                ? t.checkout.successTitle
                : isAwaiting
                  ? locale === "ar"
                    ? "بانتظار تأكيد الدفع"
                    : "Verifying Payment"
                  : order.payment_status === "cancelled"
                    ? locale === "ar"
                      ? "تم إلغاء عملية الدفع"
                      : "Payment Cancelled"
                    : locale === "ar"
                      ? "فشلت عملية الدفع"
                      : "Payment Declined"}
            </h1>

            <p className="text-sm text-[#5C5A55]">
              {isPaid
                ? order.payment_method === "visa"
                  ? `Visa${order.card_last4 ? ` •••• ${order.card_last4}` : ""} (${order.payment_provider.toUpperCase()}) — ${formatPrice(order.total)}`
                  : `${t.checkout.codOption} — ${formatPrice(order.total)}`
                : isAwaiting
                  ? locale === "ar"
                    ? "يتم التحقق من حالة الدفع مع بوابة الدفع..."
                    : "Confirming transaction status with the payment gateway..."
                  : locale === "ar"
                    ? "لم يتم خصم أي مبلغ وتمت إعادة المخزون تلقائياً."
                    : "No charge was captured and reserved items have been returned to stock."}
            </p>

            {order.payment_reference && (
              <p className="text-xs text-[#5C5A55]">
                Gateway Ref: <strong>{order.payment_reference}</strong>
              </p>
            )}

            {isPaid && order.is_gift === 1 && (
              <div className="mx-auto max-w-md rounded-lg bg-[#0E5B63]/8 px-4 py-3 text-xs text-[#08414A]">
                <Gift className="mx-auto mb-1 h-5 w-5 text-[#B39252]" />
                {t.checkout.successGiftNote.replace(
                  "{name}",
                  order.recipient_name || ""
                )}
              </div>
            )}
          </div>

          {/* Line Items Summary */}
          {order.items && order.items.length > 0 && (
            <div className="rounded-lg border border-[#E8E4DC] bg-[#F7F5EF]/50 p-4 space-y-2 text-xs">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span>
                    <strong>{item.brand}</strong>{" "}
                    {locale === "ar"
                      ? item.product_name_ar
                      : item.product_name_en}{" "}
                    {item.selected_options
                      ? `(${Object.values(item.selected_options).join(" / ")}) `
                      : ""}
                    × {item.quantity}
                  </span>
                  <span className="font-semibold">
                    {formatPrice(item.unit_price * item.quantity)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between border-t border-[#E8E4DC] pt-2 font-bold text-sm text-[#08414A]">
                <span>{t.cart.total}</span>
                <span>{formatPrice(order.total)}</span>
              </div>
            </div>
          )}

          {/* Guest Loyalty Claim on Paid Order */}
          {isPaid &&
            order.is_guest === 1 &&
            order.points_claimed === 0 &&
            !user &&
            !claimedMsg && (
              <form
                onSubmit={handleClaimGuestPoints}
                className="opal-marble-bg rounded-lg border border-[#D4AF37]/60 p-5 text-[#F7F5EF] space-y-4"
              >
                <div className="flex items-start gap-3">
                  <Award className="h-6 w-6 shrink-0 text-[#D4AF37]" />
                  <div>
                    <h2 className="font-serif-luxury text-lg font-semibold text-[#D4AF37]">
                      {t.checkout.guestClaimTitle.replace(
                        "{pts}",
                        String(order.points_earned + WELCOME_BONUS_POINTS)
                      )}
                    </h2>
                    <p className="mt-1 text-xs text-[#E8E4DC]/90">
                      {t.checkout.guestClaimDesc}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor="res-claim-pwd"
                      className="block text-[11px] uppercase tracking-wider text-[#E8E4DC] mb-1"
                    >
                      {t.checkout.claimPasswordLabel}
                    </label>
                    <input
                      id="res-claim-pwd"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      className="w-full rounded-md border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm text-[#1F1F1F]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={claimLoading}
                    className="self-end bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#08414A] uppercase hover:bg-[#E5C158]"
                  >
                    {claimLoading ? "..." : t.checkout.claimBtn}
                  </button>
                </div>
                {claimError && (
                  <p className="text-xs text-[#FDA29B]">{claimError}</p>
                )}
              </form>
            )}

          {claimedMsg && (
            <div className="rounded-lg border border-[#0E5B63] bg-[#0E5B63]/10 p-4 text-center text-sm font-medium text-[#08414A]">
              {claimedMsg}
            </div>
          )}

          <Link
            href="/"
            className="w-full inline-flex items-center justify-center gap-2 bg-[#08414A] py-3.5 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63]"
          >
            <ShoppingBag className="h-4 w-4 text-[#D4AF37]" />
            <span>{t.cart.continueShopping}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
