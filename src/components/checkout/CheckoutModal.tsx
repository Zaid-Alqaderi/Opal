"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Landmark,
  Lock,
  MessageCircle,
  Sparkles,
  Truck,
  UserCheck,
  X,
} from "lucide-react";
import {
  JD_PER_REDEMPTION_UNIT,
  POINTS_PER_JD,
  POINTS_REDEMPTION_UNIT,
} from "@/constants/loyalty";
import {
  buildWhatsAppOrderUrl,
  CLIQ_ACCOUNT_NAME,
  CLIQ_ALIAS,
  formatSelectedOptionsSummary,
} from "@/constants/payments";
import { formatPrice } from "@/lib/utils/format";
import type { Order, Product } from "@/types";
import { BrandLogo } from "@/components/common/BrandLogo";
import { useOpal } from "@/context/OpalContext";

interface CheckoutModalProps {
  products: Product[];
  onOrderSuccess: () => void;
}

export function CheckoutModal({ products, onOrderSuccess }: CheckoutModalProps) {
  const {
    locale,
    t,
    user,
    cart,
    clearCart,
    checkoutOpen,
    setCheckoutOpen,
    setAuthOpen,
    giftIntent,
    setGiftIntent,
    refreshSession,
    showToast,
  } = useOpal();

  const dialogRef = useRef<HTMLDialogElement>(null);

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [shippingCity, setShippingCity] = useState("");
  const [shippingCountry, setShippingCountry] = useState("");

  // Gifting fields
  const [isGift, setIsGift] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [recipientCity, setRecipientCity] = useState("");
  const [recipientCountry, setRecipientCountry] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [giftWrap, setGiftWrap] = useState(true);

  // Payment strictly CliQ Transfer (via WhatsApp) or COD (COD locked when isGift === true)
  const [paymentMethod, setPaymentMethod] = useState<"cliq" | "cod">("cliq");
  const [copiedAlias, setCopiedAlias] = useState(false);
  const [whatsappOpened, setWhatsappOpened] = useState(false);

  // Loyalty redemption (COD instant checkout only)
  const [redeemEnabled, setRedeemEnabled] = useState(false);
  const [pointsToRedeem, setPointsToRedeem] = useState(0);

  // Submission & Guest post-order claim
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [claimPassword, setClaimPassword] = useState("");
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimedMsg, setClaimedMsg] = useState<string | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (checkoutOpen && !dlg.open) {
      setError(null);
      setCopiedAlias(false);
      setWhatsappOpened(false);
      setIsGift(giftIntent);
      if (giftIntent) setPaymentMethod("cliq");
      if (user) {
        setCustomerName((prev) => prev || user.name);
        setCustomerEmail((prev) => prev || user.email);
      }
      dlg.showModal();
    } else if (!checkoutOpen && dlg.open) {
      dlg.close();
    }
  }, [checkoutOpen, giftIntent, user]);

  // Enforce COD lock in UI whenever Gift Mode is turned on -> auto-switch to CliQ
  useEffect(() => {
    if (isGift && paymentMethod === "cod") {
      setPaymentMethod("cliq");
    }
  }, [isGift, paymentMethod]);

  const cartDetailed = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      let delta = 0;
      if (item.selectedOptions && product.variations?.length) {
        for (const group of product.variations) {
          const opt = group.options.find(
            (o) => o.value === item.selectedOptions?.[group.id]
          );
          if (opt?.price_delta) delta += opt.price_delta;
        }
      }
      return {
        ...item,
        unitPrice: Math.max(0, product.price + delta),
        product,
      };
    })
    .filter(
      (
        x
      ): x is {
        productId: number;
        quantity: number;
        selectedOptions?: Record<string, string>;
        unitPrice: number;
        product: Product;
      } => x !== null
    );

  const subtotal = cartDetailed.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  // Max redeemable loyalty points (multiples of 100, up to 50% of subtotal)
  const maxRedeemBySubtotal =
    Math.floor((subtotal * 0.5) / JD_PER_REDEMPTION_UNIT) *
    POINTS_REDEMPTION_UNIT;
  const maxRedeemByBalance = user
    ? Math.floor(user.loyalty_points / POINTS_REDEMPTION_UNIT) *
      POINTS_REDEMPTION_UNIT
    : 0;
  const maxRedeemable = Math.min(maxRedeemBySubtotal, maxRedeemByBalance);

  useEffect(() => {
    if (!redeemEnabled || !user) {
      setPointsToRedeem(0);
    } else {
      setPointsToRedeem((prev) =>
        prev > 0 ? Math.min(prev, maxRedeemable) : maxRedeemable
      );
    }
  }, [redeemEnabled, user, maxRedeemable]);

  const isCliqMode = isGift || paymentMethod === "cliq";
  const discountAmount = isCliqMode
    ? 0
    : (pointsToRedeem / POINTS_REDEMPTION_UNIT) * JD_PER_REDEMPTION_UNIT;
  const finalTotal = Math.max(0, subtotal - discountAmount);
  const estimatedPointsEarned = Math.floor(finalTotal * POINTS_PER_JD);

  const handleClose = () => {
    setCheckoutOpen(false);
    setConfirmedOrder(null);
    setClaimedMsg(null);
    setClaimPassword("");
    setWhatsappOpened(false);
    setGiftIntent(false);
  };

  const handleCopyCliqAlias = async () => {
    try {
      await navigator.clipboard.writeText(CLIQ_ALIAS);
    } catch {
      // Fallback copy for restricted clipboard contexts
      const input = document.createElement("input");
      input.value = CLIQ_ALIAS;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
    }
    setCopiedAlias(true);
    showToast(
      locale === "ar"
        ? `تم نسخ الاسم المستعار: ${CLIQ_ALIAS}`
        : `Copied CliQ alias: ${CLIQ_ALIAS}`
    );
    window.setTimeout(() => setCopiedAlias(false), 2200);
  };

  const handleClearBagAfterWhatsApp = () => {
    clearCart();
    setGiftIntent(false);
    setWhatsappOpened(false);
    setCheckoutOpen(false);
    showToast(t.checkout.cliqClearedToast);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (cartDetailed.length === 0) return;

    // Manual CliQ-via-WhatsApp flow: never creates an unpaid DB order or deducts stock
    if (isCliqMode) {
      const whatsappUrl = buildWhatsAppOrderUrl({
        locale,
        items: cartDetailed,
        total: finalTotal,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        shippingCity: shippingCity.trim(),
        shippingCountry: shippingCountry.trim(),
        isGift,
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        recipientAddress: recipientAddress.trim(),
        recipientCity: recipientCity.trim(),
        recipientCountry: recipientCountry.trim(),
        giftMessage: giftMessage.trim(),
        giftWrap,
      });
      setWhatsappOpened(true);
      window.open(whatsappUrl, "_blank", "noopener,noreferrer");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart,
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          shippingCity,
          shippingCountry,
          isGift: false,
          paymentMethod: "cod",
          locale,
          pointsToRedeem: user && redeemEnabled ? pointsToRedeem : 0,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not place order.");
        return;
      }

      clearCart();
      setGiftIntent(false);
      onOrderSuccess();
      setConfirmedOrder(data.order);
      await refreshSession();
    } catch {
      setError("Network error while placing order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimGuestPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmedOrder) return;
    setClaimLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: confirmedOrder.customer_name,
          email: confirmedOrder.customer_email,
          password: claimPassword,
          claimOrderNumber: confirmedOrder.order_number,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account.");
        return;
      }
      await refreshSession();
      const totalCredited = (data.claimedOrderPts || 0) + 150;
      setClaimedMsg(t.checkout.claimedDone.replace("{pts}", String(totalCredited)));
      showToast(t.checkout.claimedDone.replace("{pts}", String(totalCredited)));
    } catch {
      setError("Network error claiming points.");
    } finally {
      setClaimLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="checkout-dialog-title"
      closedby="closerequest"
      onClose={handleClose}
      className="w-full max-w-3xl bg-[#F7F5EF] p-0"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/30 bg-[#08414A] px-5 py-3.5 sm:px-6 text-[#F7F5EF]">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo surface="dark" size="sm" locale={locale} />
          <h1
            id="checkout-dialog-title"
            className="font-serif-luxury text-base sm:text-lg font-semibold tracking-[0.14em] uppercase truncate"
          >
            {confirmedOrder ? t.checkout.successTitle : t.checkout.title}
          </h1>
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-[#F7F5EF] hover:bg-[#0E5B63]"
          aria-label={t.checkout.close}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="overflow-y-auto p-6">
        {confirmedOrder ? (
          <div className="space-y-6">
            <div className="rounded-sm border border-[#0E5B63]/30 bg-white p-6 text-center space-y-3">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#0E5B63]" />
              <p className="text-xs tracking-[0.2em] text-[#B39252] uppercase font-semibold">
                {t.checkout.successOrderNum}: {confirmedOrder.order_number}
              </p>
              <h2 className="font-serif-luxury text-2xl font-semibold text-[#1F1F1F]">
                {t.checkout.successTitle}
              </h2>
              <p className="text-sm text-[#5C5A55]">
                {confirmedOrder.payment_method === "cliq"
                  ? `${t.checkout.cliqOption} — ${formatPrice(confirmedOrder.total)}`
                  : confirmedOrder.payment_method === "visa"
                    ? `Visa •••• ${confirmedOrder.card_last4} — ${formatPrice(confirmedOrder.total)}`
                    : `${t.checkout.codOption} — ${formatPrice(confirmedOrder.total)}`}
              </p>
              {confirmedOrder.is_gift === 1 && (
                <div className="mx-auto max-w-md rounded-sm bg-[#0E5B63]/8 px-4 py-3 text-xs text-[#08414A]">
                  <Gift className="mx-auto mb-1 h-5 w-5 text-[#B39252]" />
                  {t.checkout.successGiftNote.replace(
                    "{name}",
                    confirmedOrder.recipient_name || ""
                  )}
                </div>
              )}
            </div>

            {/* Guest Loyalty Points Claim Box */}
            {confirmedOrder.is_guest === 1 && !user && !claimedMsg && (
              <form
                onSubmit={handleClaimGuestPoints}
                className="opal-marble-bg rounded-sm border border-[#D4AF37]/60 p-5 text-[#F7F5EF] space-y-4"
              >
                <div className="flex items-start gap-3">
                  <Award className="h-6 w-6 shrink-0 text-[#D4AF37]" />
                  <div>
                    <h3 className="font-serif-luxury text-lg font-semibold text-[#D4AF37]">
                      {t.checkout.guestClaimTitle.replace(
                        "{pts}",
                        String(confirmedOrder.points_earned + 150)
                      )}
                    </h3>
                    <p className="mt-1 text-xs text-[#E8E4DC]/90">
                      {t.checkout.guestClaimDesc}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor="claim-pwd"
                      className="block text-[11px] uppercase tracking-wider text-[#E8E4DC] mb-1"
                    >
                      {t.checkout.claimPasswordLabel}
                    </label>
                    <input
                      id="claim-pwd"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm text-[#1F1F1F]"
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
                {error && <p className="text-xs text-[#FDA29B]">{error}</p>}
              </form>
            )}

            {claimedMsg && (
              <div className="rounded-sm border border-[#0E5B63] bg-[#0E5B63]/10 p-4 text-center text-sm font-medium text-[#08414A]">
                {claimedMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="w-full bg-[#08414A] py-3 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63]"
            >
              {t.cart.continueShopping}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitOrder} className="space-y-6">
            {/* 1. Buyer Mode & Loyalty Points */}
            <fieldset className="rounded-sm border border-[#E8E4DC] bg-white p-4 space-y-3">
              <legend className="px-2 text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase">
                {t.checkout.buyerModeTitle}
              </legend>

              {user ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#1F1F1F]">
                      <UserCheck className="h-4 w-4 text-[#0E5B63]" />
                      {t.checkout.signedInAs} <strong>{user.name}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#08414A] px-2.5 py-1 text-[11px] font-semibold text-[#D4AF37]">
                      <Award className="h-3.5 w-3.5" />
                      {user.loyalty_points.toLocaleString()} {t.header.points}
                    </span>
                  </div>

                  {!isCliqMode && maxRedeemable >= POINTS_REDEMPTION_UNIT && (
                    <div className="rounded-sm border border-[#D4AF37]/40 bg-[#F7F5EF] p-3 space-y-2">
                      <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 font-semibold text-[#1F1F1F]">
                          <input
                            type="checkbox"
                            checked={redeemEnabled}
                            onChange={(e) => setRedeemEnabled(e.target.checked)}
                            className="h-4 w-4 accent-[#08414A]"
                          />
                          {t.checkout.redeemToggle}
                        </span>
                        <span className="text-[#5C5A55]">{t.checkout.redeemHint}</span>
                      </label>

                      {redeemEnabled && (
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                          <label htmlFor="redeem-pts" className="text-[#5C5A55]">
                            {t.checkout.pointsToUse}: <strong>{pointsToRedeem}</strong> (-
                            {formatPrice(discountAmount)})
                          </label>
                          <input
                            id="redeem-pts"
                            type="range"
                            min={POINTS_REDEMPTION_UNIT}
                            max={maxRedeemable}
                            step={POINTS_REDEMPTION_UNIT}
                            value={pointsToRedeem}
                            onChange={(e) => setPointsToRedeem(Number(e.target.value))}
                            className="w-44 accent-[#08414A]"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <p className="flex items-center gap-1.5 text-xs text-[#0E5B63] font-medium">
                    <Sparkles className="h-3.5 w-3.5 text-[#B39252]" />
                    {isCliqMode
                      ? t.checkout.cliqPointsNote
                      : t.checkout.willEarn.replace("{pts}", String(estimatedPointsEarned))}
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <p className="text-[#5C5A55] max-w-md">
                    {t.checkout.guestNotice.replace(
                      "{pts}",
                      String(estimatedPointsEarned)
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutOpen(false);
                      setAuthOpen(true);
                    }}
                    className="rounded-sm border border-[#08414A] px-3 py-1.5 font-semibold text-[#08414A] hover:bg-[#08414A] hover:text-[#F7F5EF] transition-colors"
                  >
                    {t.header.signIn}
                  </button>
                </div>
              )}
            </fieldset>

            {/* 2. Buyer & Delivery Details */}
            <fieldset className="rounded-sm border border-[#E8E4DC] bg-white p-4 space-y-3">
              <legend className="px-2 text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase">
                {t.checkout.shippingTitle}
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="co-name" className="block font-semibold mb-1">
                    {t.checkout.fullName} *
                  </label>
                  <input
                    id="co-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-email" className="block font-semibold mb-1">
                    {t.checkout.email} *
                  </label>
                  <input
                    id="co-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-phone" className="block font-semibold mb-1">
                    {t.checkout.phone} *
                  </label>
                  <input
                    id="co-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-country" className="block font-semibold mb-1">
                    {t.checkout.country} *
                  </label>
                  <input
                    id="co-country"
                    type="text"
                    required
                    autoComplete="country-name"
                    value={shippingCountry}
                    onChange={(e) => setShippingCountry(e.target.value)}
                    className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-city" className="block font-semibold mb-1">
                    {t.checkout.city} *
                  </label>
                  <input
                    id="co-city"
                    type="text"
                    required
                    autoComplete="address-level2"
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="co-addr" className="block font-semibold mb-1">
                    {t.checkout.address} *
                  </label>
                  <input
                    id="co-addr"
                    type="text"
                    required
                    autoComplete="street-address"
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </fieldset>

            {/* 3. Gifting Feature (Locks COD) */}
            <fieldset className="rounded-sm border border-[#0E5B63]/35 bg-white p-4 space-y-4">
              <legend className="px-2 text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase">
                {t.checkout.giftTitle}
              </legend>

              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={isGift}
                  onChange={(e) => setIsGift(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#08414A]"
                />
                <span className="text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-[#08414A]">
                    <Gift className="h-4 w-4 text-[#B39252]" />
                    {t.checkout.giftToggle}
                  </span>
                  <span className="block text-[#5C5A55] mt-0.5">{t.checkout.giftSub}</span>
                </span>
              </label>

              {isGift && (
                <div className="space-y-3 border-t border-[#E8E4DC] pt-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="rec-name" className="block font-semibold mb-1">
                        {t.checkout.recipientName} *
                      </label>
                      <input
                        id="rec-name"
                        type="text"
                        required={isGift}
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="rec-phone" className="block font-semibold mb-1">
                        {t.checkout.recipientPhone} *
                      </label>
                      <input
                        id="rec-phone"
                        type="tel"
                        required={isGift}
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(e.target.value)}
                        className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="rec-country" className="block font-semibold mb-1">
                        {t.checkout.recipientCountry} *
                      </label>
                      <input
                        id="rec-country"
                        type="text"
                        required={isGift}
                        value={recipientCountry}
                        onChange={(e) => setRecipientCountry(e.target.value)}
                        className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="rec-city" className="block font-semibold mb-1">
                        {t.checkout.recipientCity} *
                      </label>
                      <input
                        id="rec-city"
                        type="text"
                        required={isGift}
                        value={recipientCity}
                        onChange={(e) => setRecipientCity(e.target.value)}
                        className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="rec-addr" className="block font-semibold mb-1">
                      {t.checkout.recipientAddress} *
                    </label>
                    <textarea
                      id="rec-addr"
                      required={isGift}
                      rows={2}
                      value={recipientAddress}
                      onChange={(e) => setRecipientAddress(e.target.value)}
                      className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="gift-msg" className="block font-semibold mb-1">
                      {t.checkout.giftMessage}
                    </label>
                    <textarea
                      id="gift-msg"
                      rows={2}
                      value={giftMessage}
                      onChange={(e) => setGiftMessage(e.target.value)}
                      placeholder={
                        locale === "ar"
                          ? "اكتب رسالة تهنئة دافئة للمُهدى إليه..."
                          : "Write a warm personal note for the Opal gift card..."
                      }
                      className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 font-medium text-[#08414A]">
                    <input
                      type="checkbox"
                      checked={giftWrap}
                      onChange={(e) => setGiftWrap(e.target.checked)}
                      className="h-4 w-4 accent-[#08414A]"
                    />
                    {t.checkout.giftWrap}
                  </label>
                </div>
              )}
            </fieldset>

            {/* 4. Payment Method (CliQ Transfer via WhatsApp OR Cash on Delivery) */}
            <fieldset className="rounded-sm border border-[#E8E4DC] bg-white p-4 space-y-4">
              <legend className="px-2 text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase">
                {t.checkout.paymentTitle}
              </legend>
              <p className="text-[11px] text-[#5C5A55]">{t.checkout.noApplePayNote}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* CliQ Transfer Option (Allowed for regular & gift orders) */}
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-sm border p-3.5 transition-colors ${
                    isCliqMode
                      ? "border-[#08414A] bg-[#08414A]/5"
                      : "border-[#E8E4DC] hover:border-[#D4AF37]"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cliq"
                    checked={isCliqMode}
                    onChange={() => setPaymentMethod("cliq")}
                    className="mt-1 accent-[#08414A]"
                  />
                  <div className="text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#1F1F1F]">
                      <Landmark className="h-4 w-4 text-[#0E5B63]" />
                      <span>{t.checkout.cliqOption}</span>
                      <span className="rounded bg-[#08414A] px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[#D4AF37]">
                        CliQ
                      </span>
                    </div>
                    <p className="mt-1 text-[#5C5A55]">{t.checkout.cliqDesc}</p>
                  </div>
                </label>

                {/* Cash on Delivery Option (Locked when isGift is true) */}
                <label
                  className={`flex items-start gap-3 rounded-sm border p-3.5 transition-colors ${
                    isGift
                      ? "cursor-not-allowed border-[#E8E4DC] bg-[#F4F1EA] opacity-65"
                      : paymentMethod === "cod"
                        ? "cursor-pointer border-[#08414A] bg-[#08414A]/5"
                        : "cursor-pointer border-[#E8E4DC] hover:border-[#D4AF37]"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    disabled={isGift}
                    checked={!isGift && paymentMethod === "cod"}
                    onChange={() => !isGift && setPaymentMethod("cod")}
                    className="mt-1 accent-[#08414A]"
                  />
                  <div className="text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#1F1F1F]">
                      {isGift ? (
                        <Lock className="h-4 w-4 text-[#B42318]" />
                      ) : (
                        <Truck className="h-4 w-4 text-[#B39252]" />
                      )}
                      <span>{t.checkout.codOption}</span>
                    </div>
                    <p className="mt-1 text-[#5C5A55]">
                      {isGift ? t.checkout.codLockedTitle : t.checkout.codDesc}
                    </p>
                  </div>
                </label>
              </div>

              {isGift && (
                <div
                  role="note"
                  className="flex items-start gap-2.5 rounded-sm border border-[#B39252]/50 bg-[#F7F5EF] p-3 text-xs text-[#08414A]"
                >
                  <Lock className="h-4 w-4 shrink-0 text-[#B39252] mt-0.5" />
                  <div>
                    <p className="font-semibold">{t.checkout.codLockedTitle}</p>
                    <p className="text-[#5C5A55] mt-0.5">{t.checkout.codLockedReason}</p>
                  </div>
                </div>
              )}

              {/* CliQ Transfer Instructions & Screenshot-Friendly Summary Card */}
              {isCliqMode && (
                <div className="space-y-4">
                  {/* Step-by-Step Instructions + One-Click Copy Alias */}
                  <div className="rounded-sm border border-[#D4AF37]/45 bg-[#F7F5EF] p-4 space-y-3 text-xs">
                    <p className="font-semibold uppercase tracking-wider text-[#08414A]">
                      {t.checkout.cliqStepsTitle}
                    </p>
                    <ol className="space-y-2 text-[#46443F] leading-relaxed">
                      <li className="flex items-start gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#08414A] text-[10px] font-bold text-[#D4AF37]">
                          1
                        </span>
                        <span>{t.checkout.cliqStep1}</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#08414A] text-[10px] font-bold text-[#D4AF37]">
                          2
                        </span>
                        <span>{t.checkout.cliqStep2}</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#08414A] text-[10px] font-bold text-[#D4AF37]">
                          3
                        </span>
                        <span>{t.checkout.cliqStep3}</span>
                      </li>
                    </ol>

                    {/* CliQ Destination Box */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <div className="flex items-center justify-between gap-2 rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2.5">
                        <div className="min-w-0">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5A55]">
                            {t.checkout.cliqAliasLabel}
                          </span>
                          <span
                            dir="ltr"
                            className="block font-mono text-sm font-bold text-[#08414A] truncate"
                          >
                            {CLIQ_ALIAS}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyCliqAlias}
                          className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[#08414A]/30 bg-[#F7F5EF] px-2.5 py-1.5 text-[11px] font-semibold text-[#08414A] hover:bg-[#08414A] hover:text-[#F7F5EF] transition-colors"
                        >
                          {copiedAlias ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#0E5B63]" />
                              <span>{t.checkout.cliqCopied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>{t.checkout.cliqCopyAlias}</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="rounded-sm border border-[#E8E4DC] bg-white px-3 py-2.5">
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C5A55]">
                          {t.checkout.cliqAccountLabel}
                        </span>
                        <span className="block text-sm font-semibold text-[#1F1F1F] truncate">
                          {CLIQ_ACCOUNT_NAME}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Compact Screenshot-Friendly Order Summary Card */}
                  <div
                    aria-label={t.checkout.cliqSummaryTitle}
                    className="overflow-hidden rounded-sm border-2 border-[#08414A]/35 bg-white shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2 bg-[#08414A] px-4 py-2.5 text-[#F7F5EF]">
                      <div className="flex items-center gap-2">
                        <span className="font-serif-luxury text-xs font-semibold tracking-[0.18em] text-[#D4AF37] uppercase">
                          {t.checkout.cliqSummaryTitle}
                        </span>
                      </div>
                      <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-medium text-[#E8E4DC]">
                        {t.checkout.cliqScreenshotHint}
                      </span>
                    </div>

                    <div className="p-4 space-y-3 text-xs">
                      {/* Cart Items */}
                      <ul className="divide-y divide-[#E8E4DC]">
                        {cartDetailed.map((item, idx) => {
                          const itemName =
                            locale === "ar"
                              ? item.product.name_ar
                              : item.product.name_en;
                          const optsText = formatSelectedOptionsSummary(
                            item.product,
                            item.selectedOptions,
                            locale
                          );
                          return (
                            <li
                              key={`${item.productId}-${idx}`}
                              className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#1F1F1F]">
                                  <span className="text-[#9C7B3E] uppercase text-[10px] tracking-wider me-1.5">
                                    {item.product.brand}
                                  </span>
                                  {itemName}{" "}
                                  <span className="text-[#5C5A55] font-normal">
                                    × {item.quantity}
                                  </span>
                                </p>
                                {optsText && (
                                  <p className="text-[11px] text-[#0E5B63]">
                                    {optsText}
                                  </p>
                                )}
                              </div>
                              <span className="shrink-0 font-semibold text-[#1F1F1F] tabular-nums">
                                {formatPrice(item.unitPrice * item.quantity)}
                              </span>
                            </li>
                          );
                        })}
                      </ul>

                      {/* Buyer & Delivery Snapshot */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-[#E8E4DC] pt-3 text-[11px]">
                        <div className="space-y-0.5">
                          <p className="font-semibold uppercase tracking-wider text-[#08414A]">
                            {locale === "ar" ? "المشتري والتوصيل" : "Customer & Delivery"}
                          </p>
                          <p className="text-[#1F1F1F] font-medium">
                            {customerName.trim() || "—"}
                          </p>
                          <p className="text-[#5C5A55]">
                            {customerPhone.trim() || "—"}
                            {customerEmail.trim() ? ` · ${customerEmail.trim()}` : ""}
                          </p>
                          <p className="text-[#5C5A55]">
                            {[shippingAddress, shippingCity, shippingCountry]
                              .map((s) => s.trim())
                              .filter(Boolean)
                              .join(", ") || "—"}
                          </p>
                        </div>

                        {isGift ? (
                          <div className="space-y-0.5 rounded-sm bg-[#0E5B63]/6 p-2">
                            <p className="font-semibold uppercase tracking-wider text-[#08414A] flex items-center gap-1">
                              <Gift className="h-3 w-3 text-[#B39252]" />
                              {locale === "ar" ? "بيانات الهدية" : "Gift Delivery"}
                            </p>
                            <p className="text-[#1F1F1F] font-medium">
                              {recipientName.trim() || "—"}{" "}
                              {recipientPhone.trim() ? `(${recipientPhone.trim()})` : ""}
                            </p>
                            <p className="text-[#5C5A55]">
                              {[recipientAddress, recipientCity, recipientCountry]
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .join(", ") || "—"}
                            </p>
                            {giftMessage.trim() && (
                              <p className="italic text-[#08414A] line-clamp-2">
                                &ldquo;{giftMessage.trim()}&rdquo;
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-0.5 sm:text-end">
                            <p className="font-semibold uppercase tracking-wider text-[#08414A]">
                              {t.checkout.cliqOption}
                            </p>
                            <p className="text-[#1F1F1F] font-mono font-bold">
                              {CLIQ_ALIAS}
                            </p>
                            <p className="text-[#5C5A55]">{CLIQ_ACCOUNT_NAME}</p>
                          </div>
                        )}
                      </div>

                      {/* Total Strip */}
                      <div className="flex items-center justify-between border-t border-[#D4AF37]/40 pt-2.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#5C5A55]">
                          {t.cart.total} ({t.cart.shipping}: {t.cart.complimentary})
                        </span>
                        <span className="text-base font-bold text-[#08414A] tabular-nums">
                          {formatPrice(finalTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </fieldset>

            {/* Summary & Submit */}
            {!isCliqMode && (
              <div className="rounded-sm border border-[#D4AF37]/40 bg-white p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#5C5A55]">
                  <span>{t.cart.subtotal}</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#0E5B63] font-medium">
                    <span>{t.cart.discount}</span>
                    <span>-{formatPrice(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#5C5A55]">
                  <span>{t.cart.shipping}</span>
                  <span className="text-[#0E5B63]">{t.cart.complimentary}</span>
                </div>
                <div className="flex justify-between border-t border-[#E8E4DC] pt-2 text-base font-bold text-[#1F1F1F]">
                  <span>{t.cart.total}</span>
                  <span>{formatPrice(finalTotal)}</span>
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-sm bg-[#FEF3F2] px-4 py-2.5 text-xs text-[#B42318]">
                {error}
              </p>
            )}

            {isCliqMode ? (
              <div className="space-y-2.5">
                <button
                  type="submit"
                  disabled={cartDetailed.length === 0}
                  className="w-full inline-flex items-center justify-center gap-2.5 bg-[#08414A] py-4 px-5 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63] disabled:opacity-60 transition-colors shadow-md"
                >
                  <MessageCircle className="h-4 w-4 text-[#D4AF37]" />
                  <span>
                    {t.checkout.sendViaWhatsapp} • {formatPrice(finalTotal)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleClearBagAfterWhatsApp}
                  className={`w-full border py-3 px-4 text-xs font-semibold tracking-[0.14em] uppercase transition-colors ${
                    whatsappOpened
                      ? "border-[#B39252] bg-[#B39252] text-[#F7F5EF] hover:bg-[#9F7E40]"
                      : "border-[#08414A]/35 bg-white text-[#08414A] hover:border-[#08414A] hover:bg-[#F7F5EF]"
                  }`}
                >
                  {t.checkout.clearBagAfterSend}
                </button>

                <p className="text-center text-[11px] text-[#5C5A55]">
                  {t.checkout.cliqNoAutoOrderNote}
                </p>
              </div>
            ) : (
              <button
                type="submit"
                disabled={submitting || cartDetailed.length === 0}
                className="w-full bg-[#B39252] py-4 text-xs font-semibold tracking-[0.2em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40] disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? t.checkout.processing
                  : t.checkout.placeOrderCod.replace("{amount}", formatPrice(finalTotal))}
              </button>
            )}
          </form>
        )}
      </div>
    </dialog>
  );
}
