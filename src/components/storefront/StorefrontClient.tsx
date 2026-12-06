"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Gem,
  Gift,
  Heart,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { formatPrice } from "@/lib/utils/format";
import type { Category, Product } from "@/types";
import { AuthModal } from "@/components/auth/AuthModal";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CheckoutModal } from "@/components/checkout/CheckoutModal";
import { Navbar } from "@/components/layout/Navbar";
import { useOpal } from "@/context/OpalContext";
import { BrandLogo } from "@/components/common/BrandLogo";
import { FeaturedProducts } from "@/components/storefront/FeaturedProducts";

interface StorefrontClientProps {
  initialProducts: Product[];
}

const BRAND_LIST = ["ROLEX", "TOM FORD", "MONTBLANC", "OMEGA", "AMOUAGE", "OPAL"];

export function StorefrontClient({ initialProducts }: StorefrontClientProps) {
  const {
    locale,
    t,
    wishlist,
    toggleWishlist,
    addToCart,
    startGiftForProduct,
    setCartOpen,
    setGiftIntent,
    setCheckoutOpen,
    setAuthOpen,
    cart,
    showToast,
  } = useOpal();

  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [selectedCategory, setSelectedCategory] = useState<Category | "all">("all");
  const [selectedBrand, setSelectedBrand] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showWishlistOnly, setShowWishlistOnly] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [newsletterError, setNewsletterError] = useState<string | null>(null);

  const reloadProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch {
      // ignore
    }
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (showWishlistOnly && !wishlist.includes(p.id)) return false;
      if (selectedCategory !== "all" && p.category !== selectedCategory) return false;
      if (
        selectedBrand !== "all" &&
        p.brand.toUpperCase() !== selectedBrand.toUpperCase()
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hit =
          p.name_en.toLowerCase().includes(q) ||
          p.name_ar.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.description_en.toLowerCase().includes(q) ||
          p.description_ar.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [products, selectedCategory, selectedBrand, searchQuery, showWishlistOnly, wishlist]);

  const DirectionalArrow = locale === "ar" ? ArrowLeft : ArrowRight;

  const handleCurateGiftClick = () => {
    if (cart.length > 0) {
      setGiftIntent(true);
      setCheckoutOpen(true);
    } else {
      setSelectedCategory("gifts");
      document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
      showToast(
        locale === "ar"
          ? "اختر أي قطعة واضغط على أيقونة الهدية لإرسالها لشخص آخر"
          : "Select any piece or tap Gift This Piece to send directly to someone special"
      );
    }
  };

  return (
    <div className="min-h-dvh flex flex-col ivory-marble-bg">
      <Navbar
        activeCategory={selectedCategory}
        onSelectCategory={(cat) => {
          setSelectedCategory(cat);
          setSelectedBrand("all");
          setShowWishlistOnly(false);
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showWishlistOnly={showWishlistOnly}
        onToggleWishlistView={() => {
          setShowWishlistOnly((v) => !v);
          document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
        }}
      />

      <main className="flex-1">
        {/* Hero Editorial Section */}
        <section className="relative overflow-hidden border-b border-[#D4AF37]/30 bg-[#E8E4DC]">
          <div className="relative mx-auto max-w-7xl">
            <div className="relative min-h-[460px] sm:min-h-[540px] lg:min-h-[600px] flex items-center">
              <img
                src="/images/hero-collection.jpg"
                alt="Opal Luxury Watches, Perfumes & Leather Collection"
                className="absolute inset-0 h-full w-full object-cover object-center"
                fetchPriority="high"
              />
              {/* Editorial scrim so text stays razor-sharp in both LTR and RTL */}
              <div
                className={`absolute inset-0 ${
                  locale === "ar"
                    ? "bg-gradient-to-l from-[#F7F5EF]/95 via-[#F7F5EF]/75 to-transparent"
                    : "bg-gradient-to-r from-[#F7F5EF]/95 via-[#F7F5EF]/75 to-transparent"
                }`}
              />

              <div className="relative z-10 max-w-xl px-6 py-16 sm:px-10 lg:px-14">
                <p className="text-xs font-semibold tracking-[0.26em] text-[#0E5B63] uppercase">
                  {locale === "ar" ? "دار أوبال الفاخرة" : "OPAL LUXURY MAISON"}
                </p>

                <h1 className="mt-3 font-serif-luxury text-4xl sm:text-5xl lg:text-6xl font-normal tracking-[0.06em] text-[#1F1F1F] leading-[1.12]">
                  {t.hero.title}
                </h1>

                <p
                  className="mt-2.5 text-xl sm:text-2xl text-[#9C7B3E]"
                  style={{ fontFamily: "var(--font-ar-serif), serif" }}
                >
                  {t.hero.subtitleAr}
                </p>

                <p className="mt-5 max-w-md text-sm sm:text-base leading-relaxed text-[#46443F]">
                  {t.hero.description}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById("catalog")
                        ?.scrollIntoView({ behavior: "smooth" })
                    }
                    className="inline-flex items-center gap-3 bg-[#B39252] px-7 py-3.5 text-xs font-semibold tracking-[0.2em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40] transition-colors shadow-md"
                  >
                    <span>{t.hero.cta}</span>
                    <DirectionalArrow className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleCurateGiftClick}
                    className="inline-flex items-center gap-2 border border-[#08414A] bg-[#F7F5EF]/90 px-5 py-3.5 text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase hover:bg-[#08414A] hover:text-[#F7F5EF] transition-colors"
                  >
                    <Gift className="h-4 w-4 text-[#B39252]" />
                    <span>{t.hero.giftCta}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trust Pillars Strip */}
        <section className="border-b border-[#E8E4DC] bg-[#F7F5EF]">
          <div className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E8E4DC] rtl:lg:divide-x-reverse">
            {t.trust.map((item, idx) => {
              const Icon = [Gem, Truck, Gift, ShieldCheck][idx];
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-3.5 px-5 py-5 sm:px-6"
                >
                  <Icon
                    className="h-6 w-6 shrink-0 text-[#9C7B3E]"
                    strokeWidth={1.4}
                  />
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.14em] text-[#1F1F1F] uppercase">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5C5A55]">{item.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Featured Products Showcase (directly above Categories) */}
        <FeaturedProducts products={products} />

        {/* Explore by Category */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="font-serif-luxury text-2xl sm:text-3xl font-medium tracking-[0.2em] text-[#1F1F1F] uppercase">
              {t.categoriesSection.title}
            </h2>
            <p className="mt-2 text-[11px] font-medium tracking-[0.24em] text-[#5C5A55] uppercase">
              {t.categoriesSection.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(
              [
                {
                  key: "watches" as const,
                  img: "/images/watch-datejust.jpg",
                  meta: t.categoriesSection.items.watches,
                },
                {
                  key: "perfumes" as const,
                  img: "/images/perfume-opal.jpg",
                  meta: t.categoriesSection.items.perfumes,
                },
                {
                  key: "wallets" as const,
                  img: "/images/wallet-leather.jpg",
                  meta: t.categoriesSection.items.wallets,
                },
              ] as const
            ).map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.key);
                  setSelectedBrand("all");
                  setShowWishlistOnly(false);
                  document
                    .getElementById("catalog")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className="group relative aspect-[4/3] overflow-hidden border border-[#D4AF37]/30 bg-[#F4F1EA] text-center"
              >
                <img
                  src={cat.img}
                  alt={cat.meta.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#052E35]/85 via-[#052E35]/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 text-[#F7F5EF]">
                  <h3 className="font-serif-luxury text-2xl font-medium tracking-[0.18em] uppercase">
                    {cat.meta.title}
                  </h3>
                  <p className="mt-1 text-[10px] tracking-[0.24em] text-[#E8E4DC]/90 uppercase">
                    {cat.meta.subtitle}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.2em] text-[#D4AF37] uppercase">
                    {t.categoriesSection.shopNow}
                    <DirectionalArrow className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Featured Products & Full Curated Catalog */}
        <section id="catalog" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D4AF37]/35 pb-4 mb-8">
            <div className="flex items-center gap-3">
              <h2 className="font-serif-luxury text-xl sm:text-2xl font-medium tracking-[0.18em] text-[#1F1F1F] uppercase">
                {showWishlistOnly ? t.header.wishlist : t.featuredSection.title}
              </h2>
              {selectedBrand !== "all" && (
                <button
                  type="button"
                  onClick={() => setSelectedBrand("all")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#08414A] px-3 py-1 text-[10px] font-semibold tracking-wider text-[#D4AF37] uppercase"
                >
                  {selectedBrand} ✕
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-medium tracking-[0.16em] uppercase">
              {(
                [
                  { id: "all", label: t.featuredSection.all },
                  { id: "watches", label: t.featuredSection.watches },
                  { id: "perfumes", label: t.featuredSection.perfumes },
                  { id: "wallets", label: t.featuredSection.wallets },
                  { id: "gifts", label: t.featuredSection.gifts },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(tab.id);
                    setShowWishlistOnly(false);
                  }}
                  className={`pb-1 transition-colors border-b-2 ${
                    selectedCategory === tab.id && !showWishlistOnly
                      ? "border-[#B39252] text-[#08414A] font-semibold"
                      : "border-transparent text-[#5C5A55] hover:text-[#1F1F1F]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-sm border border-[#E8E4DC] bg-white py-14 text-center space-y-4">
              <p className="text-sm text-[#5C5A55]">{t.featuredSection.empty}</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("all");
                  setSelectedBrand("all");
                  setSearchQuery("");
                  setShowWishlistOnly(false);
                }}
                className="bg-[#08414A] px-6 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#F7F5EF] uppercase"
              >
                {t.featuredSection.clearFilters}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {filteredProducts.map((product) => {
                const name = locale === "ar" ? product.name_ar : product.name_en;
                const wished = wishlist.includes(product.id);

                return (
                  <article
                    key={product.id}
                    className="group flex flex-col border border-[#E8E4DC] bg-white transition-shadow hover:shadow-lg"
                  >
                    <div className="relative aspect-square overflow-hidden bg-[#F4F1EA]">
                      <Link
                        href={`/products/${product.slug}`}
                        className="block h-full w-full text-start"
                        aria-label={`${t.featuredSection.quickView}: ${product.brand} ${name}`}
                      >
                        <img
                          src={product.image_url}
                          alt={`${product.brand} ${name}`}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </Link>

                      {product.badge && (
                        <span className="pointer-events-none absolute top-2.5 inset-s-2.5 bg-[#08414A] px-2.5 py-1 text-[9px] font-semibold tracking-[0.16em] text-[#F7F5EF] uppercase">
                          {product.badge}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleWishlist(product.id)}
                        className={`absolute top-2.5 inset-e-2.5 flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                          wished
                            ? "border-[#08414A] bg-[#08414A] text-[#D4AF37]"
                            : "border-[#E8E4DC] bg-white/90 text-[#1F1F1F] hover:border-[#B39252]"
                        }`}
                        aria-label={`${t.header.wishlist}: ${name}`}
                      >
                        <Heart
                          className="h-4 w-4"
                          fill={wished ? "currentColor" : "none"}
                        />
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <p className="text-[10px] font-semibold tracking-[0.18em] text-[#5C5A55] uppercase">
                          {product.brand}
                        </p>
                        <Link
                          href={`/products/${product.slug}`}
                          className="mt-1 block text-start font-serif-luxury text-base sm:text-lg font-medium text-[#1F1F1F] hover:text-[#0E5B63] line-clamp-1"
                        >
                          {name}
                        </Link>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-sm sm:text-base font-bold text-[#1F1F1F]">
                            {formatPrice(product.price)}
                          </span>
                          {product.stock <= 5 && product.stock > 0 && (
                            <span className="text-[10px] font-medium text-[#B39252]">
                              {t.featuredSection.lowStock.replace(
                                "{n}",
                                String(product.stock)
                              )}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex gap-1.5">
                        <button
                          type="button"
                          disabled={product.stock === 0}
                          onClick={() => addToCart(product, 1)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#B39252] py-2.5 px-2 text-[11px] font-semibold tracking-[0.16em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40] disabled:bg-[#D5D1C8] disabled:text-[#5C5A55] transition-colors"
                        >
                          <ShoppingBag className="h-3.5 w-3.5 hidden sm:inline" />
                          <span>
                            {product.stock === 0
                              ? t.featuredSection.outOfStock
                              : t.featuredSection.addToCart}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={product.stock === 0}
                          onClick={() => startGiftForProduct(product)}
                          title={t.featuredSection.sendAsGift}
                          aria-label={`${t.featuredSection.sendAsGift}: ${name}`}
                          className="inline-flex items-center justify-center border border-[#08414A]/30 bg-[#08414A]/5 px-2.5 text-[#08414A] hover:bg-[#08414A] hover:text-[#D4AF37] disabled:opacity-40 transition-colors"
                        >
                          <Gift className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Signature Gifting Showcase */}
        <section
          id="gifting-section"
          className="border-y border-[#D4AF37]/30 bg-[#EFECE3]"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-2 items-center">
            <div className="aspect-[16/11] lg:aspect-auto lg:h-full overflow-hidden">
              <img
                src="/images/gift-packaging.jpg"
                alt="Opal Luxury Teal Marble Gift Packaging"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="p-8 sm:p-12 lg:p-16 space-y-5">
              <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-[#0E5B63] uppercase">
                <Gift className="h-4 w-4 text-[#B39252]" />
                {t.giftingBanner.eyebrow}
              </p>
              <h2 className="font-serif-luxury text-3xl sm:text-4xl font-medium tracking-[0.06em] text-[#1F1F1F]">
                {t.giftingBanner.title}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[#5C5A55]">
                {t.giftingBanner.description}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCurateGiftClick}
                  className="inline-flex items-center gap-2.5 bg-[#08414A] px-7 py-3.5 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63] transition-colors"
                >
                  <Gift className="h-4 w-4 text-[#D4AF37]" />
                  <span>{t.giftingBanner.cta}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="inline-flex items-center gap-2 border border-[#B39252] px-5 py-3.5 text-xs font-semibold tracking-[0.14em] text-[#8A6D35] uppercase hover:bg-[#B39252] hover:text-[#F7F5EF] transition-colors"
                >
                  <Award className="h-4 w-4" />
                  <span>{t.footer.links.loyalty}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Iconic Brands Dark Marble Section */}
        <section id="brands-section" className="opal-marble-bg text-[#F7F5EF]">
          <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-12 items-center gap-8 px-6 py-14 sm:px-10">
            <div className="lg:col-span-5 space-y-3">
              <h2 className="font-serif-luxury text-2xl sm:text-3xl font-normal tracking-[0.16em] uppercase">
                {t.brandsSection.title}
                <span className="block text-[#D4AF37] mt-1">
                  {t.brandsSection.subtitle}
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-[#E8E4DC]/85">
                {t.brandsSection.description}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedBrand("all");
                  setSelectedCategory("all");
                  document
                    .getElementById("catalog")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className="mt-3 inline-flex items-center gap-2 bg-[#B39252] px-6 py-2.5 text-[11px] font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40] transition-colors"
              >
                <span>{t.brandsSection.cta}</span>
                <DirectionalArrow className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-4">
              {BRAND_LIST.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => {
                    setSelectedBrand(brand);
                    setSelectedCategory("all");
                    setShowWishlistOnly(false);
                    document
                      .getElementById("catalog")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className={`border py-5 px-4 text-center font-serif-luxury text-base sm:text-lg tracking-[0.22em] uppercase transition-colors ${
                    selectedBrand === brand
                      ? "border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37]"
                      : "border-[#D4AF37]/25 bg-white/5 text-[#F7F5EF] hover:border-[#D4AF37] hover:bg-white/10"
                  }`}
                >
                  {brand}
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#052E35] text-[#E8E4DC] border-t border-[#D4AF37]/30">
        <div className="mx-auto max-w-7xl px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <Link
              href="/"
              className="inline-block rounded-2xl"
              aria-label={
                locale === "ar"
                  ? "الرئيسية — دار أوبال الفاخرة"
                  : "OPAL Luxury Maison — Home"
              }
            >
              <BrandLogo surface="dark" size="xl" locale={locale} />
            </Link>
            <p className="text-[11px] tracking-[0.2em] text-[#D4AF37] uppercase">
              {t.tagline}
            </p>
            <p
              className="text-base text-[#E8E4DC]/85"
              style={{ fontFamily: "var(--font-ar-serif), serif" }}
            >
              {t.taglineAr}
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <h3 className="font-semibold tracking-[0.18em] text-[#D4AF37] uppercase">
              {t.footer.shop}
            </h3>
            <ul className="space-y-2 text-[#E8E4DC]/80">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("watches");
                    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="hover:text-[#D4AF37]"
                >
                  {t.footer.links.watches}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("perfumes");
                    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="hover:text-[#D4AF37]"
                >
                  {t.footer.links.perfumes}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("wallets");
                    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="hover:text-[#D4AF37]"
                >
                  {t.footer.links.wallets}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("gifts");
                    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="hover:text-[#D4AF37]"
                >
                  {t.footer.links.gifts}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-xs">
            <h3 className="font-semibold tracking-[0.18em] text-[#D4AF37] uppercase">
              {t.footer.care}
            </h3>
            <ul className="space-y-2 text-[#E8E4DC]/80">
              <li>
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="hover:text-[#D4AF37]"
                >
                  {t.footer.links.loyalty}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  className="hover:text-[#D4AF37]"
                >
                  {t.header.bag}
                </button>
              </li>
              <li>
                <Link href="/orders/track" className="hover:text-[#D4AF37]">
                  {t.footer.links.track}
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-[#D4AF37] font-semibold text-[#D4AF37]">
                  {t.footer.links.admin}
                </Link>
              </li>
              <li>
                <span className="text-[#E8E4DC]/65">
                  {locale === "ar"
                    ? "تحويل CliQ والدفع عند الاستلام"
                    : "CliQ Transfer & Cash on Delivery"}
                </span>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-xs">
            <h3 className="font-semibold tracking-[0.18em] text-[#D4AF37] uppercase">
              {t.footer.join}
            </h3>
            <p className="text-[#E8E4DC]/80 leading-relaxed">{t.footer.joinDesc}</p>
            {newsletterDone ? (
              <p className="text-[#D4AF37] font-medium">{t.footer.subscribed}</p>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newsletterEmail.trim() || newsletterBusy) return;
                  setNewsletterBusy(true);
                  setNewsletterError(null);
                  try {
                    const res = await fetch("/api/newsletter", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        email: newsletterEmail.trim(),
                        locale,
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      setNewsletterError(data.error || "Could not subscribe.");
                    } else {
                      setNewsletterDone(true);
                    }
                  } catch {
                    setNewsletterError("Network error. Please try again.");
                  } finally {
                    setNewsletterBusy(false);
                  }
                }}
                className="space-y-2"
              >
                <div className="flex">
                  <label htmlFor="newsletter-email" className="visually-hidden">
                    {t.footer.emailPlaceholder}
                  </label>
                  <input
                    id="newsletter-email"
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder={t.footer.emailPlaceholder}
                    className="w-full border border-[#D4AF37]/40 bg-[#08414A] px-3 py-2 text-xs text-[#F7F5EF] placeholder:text-[#E8E4DC]/50"
                  />
                  <button
                    type="submit"
                    disabled={newsletterBusy}
                    className="bg-[#B39252] px-4 text-[#F7F5EF] hover:bg-[#9F7E40] disabled:opacity-60"
                    aria-label="Subscribe"
                  >
                    <DirectionalArrow className="h-4 w-4" />
                  </button>
                </div>
                {newsletterError && (
                  <p className="text-[11px] text-[#FDA29B]">{newsletterError}</p>
                )}
              </form>
            )}
          </div>
        </div>

        <div className="border-t border-[#D4AF37]/20 px-6 py-4">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-[11px] text-[#E8E4DC]/70">
            <span>{t.footer.copyright}</span>
            <span>{t.footer.bottomTag}</span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <CartDrawer products={products} />
      <AuthModal />
      <CheckoutModal products={products} onOrderSuccess={reloadProducts} />
    </div>
  );
}
