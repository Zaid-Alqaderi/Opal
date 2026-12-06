"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  Eye,
  EyeOff,
  Gift,
  LogOut,
  Package,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  JD_PER_REDEMPTION_UNIT,
  POINTS_REDEMPTION_UNIT,
} from "@/constants/loyalty";
import { formatPrice, translateTier } from "@/lib/utils/format";
import { BrandLogo } from "@/components/common/BrandLogo";
import { useOpal } from "@/context/OpalContext";

export function AuthModal() {
  const {
    locale,
    t,
    user,
    orders,
    loyaltyTransactions,
    authOpen,
    setAuthOpen,
    refreshSession,
    logout,
    showToast,
  } = useOpal();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (authOpen && !dlg.open) {
      setError(null);
      dlg.showModal();
    } else if (!authOpen && dlg.open) {
      dlg.close();
    }
  }, [authOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "login" ? { email, password } : { name, email, password }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
      } else {
        await refreshSession();
        showToast(
          mode === "login"
            ? locale === "ar"
              ? `أهلاً بعودتك، ${data.user.name}`
              : `Welcome back, ${data.user.name}`
            : locale === "ar"
              ? "تم إنشاء الحساب وإضافة 150 نقطة ترحيبية!"
              : "Account created! +150 Welcome Points added."
        );
        setPassword("");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const rewardValue = user
    ? Math.floor(user.loyalty_points / POINTS_REDEMPTION_UNIT) *
      JD_PER_REDEMPTION_UNIT
    : 0;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="auth-dialog-title"
      closedby="any"
      onClose={() => setAuthOpen(false)}
      onClick={(e) => {
        if (e.target === dialogRef.current) setAuthOpen(false);
      }}
      className="w-full max-w-xl bg-[#F7F5EF] p-0"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/30 bg-[#08414A] px-5 py-3.5 sm:px-6 text-[#F7F5EF]">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo surface="dark" size="sm" locale={locale} />
          <h1
            id="auth-dialog-title"
            className="font-serif-luxury text-base sm:text-lg font-semibold tracking-[0.14em] uppercase truncate"
          >
            {user
              ? t.auth.accountOverview
              : mode === "login"
                ? t.auth.signInTitle
                : t.auth.registerTitle}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setAuthOpen(false)}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-[#F7F5EF] hover:bg-[#0E5B63]"
          aria-label={t.checkout.close}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="overflow-y-auto p-6 space-y-6">
        {user ? (
          <>
            {/* Opal Privé Loyalty Card */}
            <div className="opal-marble-bg rounded-sm border border-[#D4AF37]/60 p-6 text-[#F7F5EF] shadow-lg">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] tracking-[0.22em] text-[#D4AF37] uppercase">
                    OPAL PRIVÉ • {translateTier(user.tier, locale)}
                  </p>
                  <h2 className="mt-1 font-serif-luxury text-2xl font-semibold">
                    {user.name}
                  </h2>
                  <p className="text-xs text-[#E8E4DC]/80">{user.email}</p>
                </div>
                <div className="text-end">
                  <p className="text-[11px] tracking-[0.16em] text-[#E8E4DC]/80 uppercase">
                    {t.auth.balanceLabel}
                  </p>
                  <p className="mt-1 flex items-center justify-end gap-1.5 text-2xl font-bold text-[#D4AF37]">
                    <Award className="h-6 w-6" />
                    {user.loyalty_points.toLocaleString()} {t.header.points}
                  </p>
                  <p className="text-xs text-[#E8E4DC]/85">
                    {t.auth.pointsValue}: {formatPrice(rewardValue)}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#D4AF37]/25 pt-4">
                {user.role === "admin" ? (
                  <Link
                    href="/admin"
                    onClick={() => setAuthOpen(false)}
                    className="inline-flex items-center gap-2 bg-[#D4AF37] px-4 py-2 text-xs font-semibold tracking-wider text-[#08414A] uppercase hover:bg-[#E5C158]"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {t.auth.goToAdmin}
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#E8E4DC]">
                    <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                    {locale === "ar"
                      ? "تُضاف 1 نقطة مقابل كل 1 د.أ وتُستبدل عند الدفع"
                      : "Earn 1 pt per 1 JD spent • Redeem 100 pts = 5 JD"}
                  </span>
                )}

                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-[#F7F5EF]/30 px-3 py-1.5 text-xs text-[#F7F5EF] hover:bg-white/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t.auth.signOut}
                </button>
              </div>
            </div>

            {/* Order History */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase">
                  <Package className="h-4 w-4 text-[#B39252]" />
                  {t.auth.orderHistory}
                </h3>
                <Link
                  href="/orders/track"
                  onClick={() => setAuthOpen(false)}
                  className="text-[11px] font-semibold text-[#0E5B63] hover:underline"
                >
                  {t.footer.links.track}
                </Link>
              </div>
              {orders.length === 0 ? (
                <p className="rounded-sm border border-[#E8E4DC] bg-white p-4 text-xs text-[#5C5A55]">
                  {t.auth.noOrders}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-56 overflow-y-auto pe-1">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-sm border border-[#E8E4DC] bg-white p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#1F1F1F]">
                          {order.order_number}
                        </span>
                        <div className="flex items-center gap-2">
                          {order.is_gift === 1 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#0E5B63]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0E5B63]">
                              <Gift className="h-3 w-3" />
                              {order.recipient_name}
                            </span>
                          )}
                          <span className="rounded-full bg-[#E8E4DC] px-2 py-0.5 text-[10px] font-medium uppercase">
                            {order.status}
                          </span>
                        </div>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between text-[#5C5A55]">
                        <span>
                          {order.payment_method === "cliq"
                            ? t.checkout.cliqOption
                            : order.payment_method === "visa"
                              ? `Visa •••• ${order.card_last4 || "4242"}`
                              : t.checkout.codOption}
                        </span>
                        <span className="font-semibold text-[#1F1F1F]">
                          {formatPrice(order.total)} (+{order.points_earned}{" "}
                          {t.header.points})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Points Activity */}
            {loyaltyTransactions.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase">
                  {t.auth.pointsLedger}
                </h3>
                <ul className="divide-y divide-[#E8E4DC] rounded-sm border border-[#E8E4DC] bg-white text-xs max-h-40 overflow-y-auto">
                  {loyaltyTransactions.map((tx) => (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between px-3.5 py-2.5"
                    >
                      <span className="text-[#1F1F1F]">{tx.reason}</span>
                      <span
                        className={`font-semibold ${
                          tx.points_delta >= 0 ? "text-[#0E5B63]" : "text-[#B42318]"
                        }`}
                      >
                        {tx.points_delta >= 0
                          ? `+${tx.points_delta}`
                          : tx.points_delta}{" "}
                        {t.header.points}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Quick Demo Fill */}
            <div className="flex flex-wrap items-center gap-2 rounded-sm border border-[#D4AF37]/40 bg-white p-3 text-xs">
              <span className="font-medium text-[#5C5A55]">
                {locale === "ar" ? "دخول سريع للتجربة:" : "Quick Demo Access:"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setEmail("layla@opal.luxury");
                  setPassword("OpalMember2026!");
                }}
                className="rounded-sm bg-[#0E5B63]/10 px-2.5 py-1 font-semibold text-[#0E5B63] hover:bg-[#0E5B63]/20"
              >
                {t.auth.demoCustomer}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setEmail("admin@opal.luxury");
                  setPassword("OpalAdmin2026!");
                }}
                className="rounded-sm bg-[#B39252]/15 px-2.5 py-1 font-semibold text-[#8A6D35] hover:bg-[#B39252]/25"
              >
                {t.auth.demoAdmin}
              </button>
            </div>

            {mode === "register" && (
              <div className="space-y-1">
                <label htmlFor="auth-name" className="block text-xs font-semibold uppercase tracking-wider">
                  {t.auth.nameLabel} *
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="auth-email" className="block text-xs font-semibold uppercase tracking-wider">
                {t.auth.emailLabel} *
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                required
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="auth-password" className="block text-xs font-semibold uppercase tracking-wider">
                {t.auth.passwordLabel} *
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPwd ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3.5 py-2.5 pe-11 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-pressed={showPwd}
                  aria-label={showPwd ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 inset-e-0 flex items-center px-3 text-[#5C5A55] hover:text-[#1F1F1F]"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-sm bg-[#FEF3F2] px-3 py-2 text-xs text-[#B42318]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#08414A] py-3 text-xs font-semibold tracking-[0.2em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63] disabled:opacity-60"
            >
              {loading
                ? "..."
                : mode === "login"
                  ? t.auth.signInBtn
                  : t.auth.registerBtn}
            </button>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode(mode === "login" ? "register" : "login");
                }}
                className="text-xs font-medium text-[#0E5B63] underline-offset-4 hover:underline"
              >
                {mode === "login" ? t.auth.switchRegister : t.auth.switchLogin}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
