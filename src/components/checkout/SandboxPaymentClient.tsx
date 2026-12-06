"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CreditCard,
  Lock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { useOpal } from "@/context/OpalContext";
import { formatPrice } from "@/lib/utils/format";
import { formatVisaNumber, sanitizeDigits } from "@/lib/utils/validation";
import type { Order } from "@/types";

interface SandboxPaymentClientProps {
  order: Order;
  reference: string;
  token: string;
}

export function SandboxPaymentClient({
  order,
  reference,
  token,
}: SandboxPaymentClientProps) {
  const { locale } = useOpal();

  const [cardHolder, setCardHolder] = useState(order.customer_name || "Opal Client");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [busy, setBusy] = useState<"paid" | "failed" | "cancelled" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submitOutcome = async (outcome: "paid" | "failed" | "cancelled") => {
    setError(null);
    setBusy(outcome);
    try {
      const res = await fetch("/api/payments/sandbox/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: order.order_number,
          reference,
          token,
          outcome,
          visa:
            outcome === "paid"
              ? { cardHolder, cardNumber, expiry, cvv }
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Payment verification failed.");
        setBusy(null);
        return;
      }
      window.location.assign(data.redirectUrl);
    } catch {
      setError("Network error communicating with sandbox gateway.");
      setBusy(null);
    }
  };

  return (
    <div className="min-h-dvh ivory-marble-bg flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl rounded-xl border border-[#D4AF37]/40 bg-white overflow-hidden shadow-2xl">
        {/* Hosted Gateway Header */}
        <div className="opal-marble-bg px-6 py-5 text-[#F7F5EF] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo
              surface="dark"
              size="sm"
              showWordmark
              priority
              locale={locale}
            />
            <div className="border-s border-white/20 ps-3">
              <p className="text-[10px] font-semibold tracking-[0.22em] text-[#D4AF37] uppercase">
                {locale === "ar"
                  ? "بوابة الدفع التجريبية الآمنة"
                  : "HOSTED VISA CHECKOUT • SANDBOX MODE"}
              </p>
              <p className="text-xs text-[#E8E4DC]/90">
                {order.order_number} · {reference}
              </p>
            </div>
          </div>

          <div className="text-end">
            <p className="text-[10px] uppercase tracking-wider text-[#E8E4DC]/80">
              {locale === "ar" ? "المبلغ المستحق" : "Amount Due"}
            </p>
            <p className="font-serif-luxury text-2xl font-bold text-[#D4AF37]">
              {formatPrice(order.total)}
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3 rounded-lg border border-[#0E5B63]/25 bg-[#0E5B63]/5 p-4 text-xs text-[#08414A]">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#0E5B63]" />
            <div>
              <p className="font-semibold">
                {locale === "ar"
                  ? "محاكاة بوابة PayTabs الأردن (JOD)"
                  : "PayTabs Jordan (JOD) Local Sandbox Simulator"}
              </p>
              <p className="mt-0.5 text-[#5C5A55]">
                {locale === "ar"
                  ? "هذه الشاشة تحاكي صفحة الدفع الخارجية. عند إضافة مفاتيح PayTabs في ملف البيئة سيتم تحويل العميل إلى PayTabs مباشرة."
                  : "This screen simulates the external Hosted Payment Page while client merchant keys are pending. Once PAYTABS_PROFILE_ID and PAYTABS_SERVER_KEY are configured, checkout redirects directly to PayTabs Jordan."}
              </p>
            </div>
          </div>

          {/* Visa Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitOutcome("paid");
            }}
            className="space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-semibold uppercase tracking-wider text-[#08414A]">
                <CreditCard className="h-4 w-4 text-[#B39252]" />
                <span>Visa Card Details</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setCardHolder(order.customer_name || "Opal Client");
                  setCardNumber("4111 1111 1111 1111");
                  setExpiry("12/29");
                  setCvv("888");
                }}
                className="font-semibold text-[#0E5B63] underline underline-offset-2"
              >
                {locale === "ar"
                  ? "تعبئة بطاقة فيزا تجريبية (4111...1111)"
                  : "Fill Sample Visa (4111...1111)"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="sbx-holder" className="block font-semibold mb-1">
                  {locale === "ar" ? "اسم حامل البطاقة" : "Cardholder Name"} *
                </label>
                <input
                  id="sbx-holder"
                  type="text"
                  required
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  className="w-full rounded-lg border border-[#D4AF37]/50 px-3 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sbx-number" className="block font-semibold mb-1">
                  {locale === "ar" ? "رقم بطاقة فيزا" : "Visa Card Number"} *
                </label>
                <input
                  id="sbx-number"
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="4xxx xxxx xxxx xxxx"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatVisaNumber(e.target.value))}
                  className="w-full rounded-lg border border-[#D4AF37]/50 px-3 py-2.5 text-sm tracking-wider"
                />
              </div>

              <div>
                <label htmlFor="sbx-exp" className="block font-semibold mb-1">
                  {locale === "ar" ? "تاريخ الانتهاء (MM/YY)" : "Expiry (MM/YY)"} *
                </label>
                <input
                  id="sbx-exp"
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="MM/YY"
                  maxLength={5}
                  value={expiry}
                  onChange={(e) => {
                    const d = sanitizeDigits(e.target.value).slice(0, 4);
                    setExpiry(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
                  }}
                  className="w-full rounded-lg border border-[#D4AF37]/50 px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sbx-cvv" className="block font-semibold mb-1">
                  CVV *
                </label>
                <input
                  id="sbx-cvv"
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="123"
                  maxLength={3}
                  value={cvv}
                  onChange={(e) =>
                    setCvv(sanitizeDigits(e.target.value).slice(0, 3))
                  }
                  className="w-full rounded-lg border border-[#D4AF37]/50 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2.5 text-xs text-[#B42318]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy !== null}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#08414A] py-3.5 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63] disabled:opacity-60"
            >
              <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>
                {busy === "paid"
                  ? "..."
                  : locale === "ar"
                    ? `تأكيد الدفع (${formatPrice(order.total)})`
                    : `Authorize & Pay ${formatPrice(order.total)}`}
              </span>
            </button>
          </form>

          {/* Sandbox Failure & Cancel Simulation Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E4DC] pt-4 text-xs">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => submitOutcome("failed")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#B42318]/40 px-3.5 py-2 font-semibold text-[#B42318] hover:bg-[#FEF3F2] disabled:opacity-60"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              <span>
                {busy === "failed"
                  ? "..."
                  : locale === "ar"
                    ? "محاكاة فشل البطاقة"
                    : "Simulate Declined Card"}
              </span>
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => submitOutcome("cancelled")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E4DC] px-3.5 py-2 font-semibold text-[#5C5A55] hover:bg-[#F7F5EF] disabled:opacity-60"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>
                  {busy === "cancelled"
                    ? "..."
                    : locale === "ar"
                      ? "إلغاء الدفع"
                      : "Cancel Payment"}
                </span>
              </button>

              <Link
                href="/"
                className="inline-flex items-center gap-1 text-[#0E5B63] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{locale === "ar" ? "المتجر" : "Store"}</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
