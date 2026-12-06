"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Award,
  Globe,
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import { useOpal } from "@/context/OpalContext";
import { BrandLogo } from "@/components/common/BrandLogo";
import type { Category } from "@/types";

interface NavbarProps {
  activeCategory?: string;
  onSelectCategory?: (cat: Category | "all") => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  showWishlistOnly?: boolean;
  onToggleWishlistView?: () => void;
}

export function Navbar({
  onSelectCategory,
  searchQuery = "",
  onSearchChange,
  showWishlistOnly = false,
  onToggleWishlistView,
}: NavbarProps) {
  const {
    locale,
    toggleLocale,
    t,
    user,
    cart,
    wishlist,
    setCartOpen,
    setAuthOpen,
  } = useOpal();

  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const totalBagCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  const handleCategoryClick = (cat: Category | "all", anchorId = "catalog") => {
    if (onSelectCategory) {
      onSelectCategory(cat);
    }
    setMobileMenuOpen(false);
    const el = document.getElementById(anchorId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#D4AF37]/30 bg-[#F7F5EF]/95 backdrop-blur-md">
      {/* Top Announcement Bar */}
      <div className="bg-[#08414A] text-[#F7F5EF] border-b border-[#D4AF37]/30">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-[11px] tracking-[0.16em]">
          <span className="hidden sm:inline-block text-[#E8E4DC]/90 truncate">
            {t.announcement}
          </span>
          <span className="sm:hidden text-[#E8E4DC]/90 truncate">
            {locale === "ar" ? "أوبال • شحن دولي مجاني" : "OPAL • COMPLIMENTARY SHIPPING"}
          </span>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#D4AF37]/40 px-2.5 py-0.5 text-[11px] font-medium tracking-wider text-[#F7F5EF] hover:bg-[#0E5B63] transition-colors"
              aria-label={locale === "en" ? "Switch to Arabic" : "Switch to English"}
            >
              <Globe className="h-3 w-3 text-[#D4AF37]" />
              <span>{locale === "en" ? "عربي" : "EN"}</span>
            </button>

            <Link
              href="/admin"
              className="inline-flex items-center gap-1 text-[11px] font-medium tracking-wider text-[#D4AF37] hover:text-[#F7F5EF] transition-colors"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t.nav.admin}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-4 px-4 py-2.5 sm:py-3">
        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-sm text-[#1F1F1F] hover:bg-[#E8E4DC] lg:hidden"
          aria-expanded={mobileMenuOpen}
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        {/* Brand Lockup */}
        <Link
          href="/"
          className="shrink-0 rounded-xl"
          aria-label={
            locale === "ar"
              ? "الرئيسية — دار أوبال الفاخرة"
              : "OPAL Luxury Maison — Home"
          }
        >
          <BrandLogo
            surface="light"
            size="md"
            showWordmark
            hideWordmarkOnSmallMobile
            priority
            locale={locale}
          />
        </Link>

        {/* Desktop Nav Links */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-7 text-xs font-medium tracking-[0.18em] text-[#1F1F1F]"
        >
          <button
            type="button"
            onClick={() => handleCategoryClick("all")}
            className="hover:text-[#0E5B63] transition-colors uppercase"
          >
            {t.nav.new}
          </button>
          <button
            type="button"
            onClick={() => handleCategoryClick("watches")}
            className="hover:text-[#0E5B63] transition-colors uppercase"
          >
            {t.nav.watches}
          </button>
          <button
            type="button"
            onClick={() => handleCategoryClick("perfumes")}
            className="hover:text-[#0E5B63] transition-colors uppercase"
          >
            {t.nav.perfumes}
          </button>
          <button
            type="button"
            onClick={() => handleCategoryClick("wallets")}
            className="hover:text-[#0E5B63] transition-colors uppercase"
          >
            {t.nav.wallets}
          </button>
          <button
            type="button"
            onClick={() => handleCategoryClick("all", "brands-section")}
            className="hover:text-[#0E5B63] transition-colors uppercase"
          >
            {t.nav.brands}
          </button>
          <button
            type="button"
            onClick={() => handleCategoryClick("gifts", "gifting-section")}
            className="inline-flex items-center gap-1.5 text-[#0E5B63] font-semibold hover:text-[#B39252] transition-colors uppercase"
          >
            {t.nav.gifts}
          </button>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {onSearchChange && (
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm text-[#1F1F1F] hover:bg-[#E8E4DC] transition-colors"
              aria-expanded={searchOpen}
              aria-label={t.header.searchLabel}
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={1.6} />
            </button>
          )}

          {/* Account / Loyalty Trigger */}
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-sm border border-transparent px-2.5 text-xs font-medium text-[#1F1F1F] hover:border-[#D4AF37]/40 hover:bg-[#E8E4DC]/60 transition-colors"
            aria-label={t.header.account}
          >
            <User className="h-[18px] w-[18px]" strokeWidth={1.6} />
            {user ? (
              <span className="hidden sm:inline-flex items-center gap-1.5">
                <span className="max-w-[90px] truncate">{user.name.split(" ")[0]}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#08414A] px-2 py-0.5 text-[10px] font-semibold text-[#D4AF37]">
                  <Award className="h-3 w-3" />
                  {user.loyalty_points.toLocaleString()} {t.header.points}
                </span>
              </span>
            ) : (
              <span className="hidden sm:inline text-[11px] tracking-wider uppercase">
                {t.header.signIn} / {t.header.guest}
              </span>
            )}
          </button>

          {/* Wishlist Trigger */}
          {onToggleWishlistView && (
            <button
              type="button"
              onClick={onToggleWishlistView}
              className={`relative inline-flex h-10 w-10 items-center justify-center rounded-sm transition-colors ${
                showWishlistOnly
                  ? "bg-[#08414A] text-[#D4AF37]"
                  : "text-[#1F1F1F] hover:bg-[#E8E4DC]"
              }`}
              aria-pressed={showWishlistOnly}
              aria-label={t.header.wishlist}
            >
              <Heart
                className="h-[18px] w-[18px]"
                strokeWidth={1.6}
                fill={showWishlistOnly ? "currentColor" : "none"}
              />
              {wishlist.length > 0 && (
                <span className="absolute top-1.5 inset-e-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B39252] px-1 text-[10px] font-bold text-[#F7F5EF]">
                  {wishlist.length}
                </span>
              )}
            </button>
          )}

          {/* Cart Bag Trigger */}
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-sm text-[#1F1F1F] hover:bg-[#E8E4DC] transition-colors"
            aria-label={t.header.bag}
          >
            <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.6} />
            <span className="absolute top-1.5 inset-e-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#08414A] px-1 text-[10px] font-bold text-[#F7F5EF]">
              {totalBagCount}
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && onSearchChange && (
        <div className="border-t border-[#E8E4DC] bg-[#F7F5EF] px-4 py-3">
          <search className="mx-auto max-w-3xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="flex items-center gap-2"
            >
              <label htmlFor="opal-search" className="visually-hidden">
                {t.header.searchLabel}
              </label>
              <input
                id="opal-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.header.searchPlaceholder}
                autoCorrect="off"
                spellCheck={false}
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-4 py-2.5 text-sm text-[#1F1F1F] placeholder:text-[#5C5A55]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  className="rounded-sm border border-[#E8E4DC] px-3 py-2.5 text-xs font-medium hover:bg-[#E8E4DC]"
                >
                  ✕
                </button>
              )}
            </form>
          </search>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="border-t border-[#E8E4DC] bg-[#F7F5EF] px-4 py-4 lg:hidden"
        >
          <div className="flex flex-col gap-3 text-xs font-medium tracking-[0.18em]">
            <button
              type="button"
              onClick={() => handleCategoryClick("all")}
              className="py-2 text-start uppercase hover:text-[#0E5B63]"
            >
              {t.nav.new}
            </button>
            <button
              type="button"
              onClick={() => handleCategoryClick("watches")}
              className="py-2 text-start uppercase hover:text-[#0E5B63]"
            >
              {t.nav.watches}
            </button>
            <button
              type="button"
              onClick={() => handleCategoryClick("perfumes")}
              className="py-2 text-start uppercase hover:text-[#0E5B63]"
            >
              {t.nav.perfumes}
            </button>
            <button
              type="button"
              onClick={() => handleCategoryClick("wallets")}
              className="py-2 text-start uppercase hover:text-[#0E5B63]"
            >
              {t.nav.wallets}
            </button>
            <button
              type="button"
              onClick={() => handleCategoryClick("all", "brands-section")}
              className="py-2 text-start uppercase hover:text-[#0E5B63]"
            >
              {t.nav.brands}
            </button>
            <button
              type="button"
              onClick={() => handleCategoryClick("gifts", "gifting-section")}
              className="py-2 text-start font-semibold text-[#0E5B63] uppercase"
            >
              {t.nav.gifts}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
