"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Gift,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { AuthModal } from "@/components/auth/AuthModal";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CheckoutModal } from "@/components/checkout/CheckoutModal";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Navbar } from "@/components/layout/Navbar";
import { ProductVariations } from "@/components/product/ProductVariations";
import {
  GENDER_OPTIONS,
  buildAllSpecRows,
  buildSummarySpecs,
  getCategoryDisplayLabel,
  translateOption,
} from "@/constants/productDetails";
import { useOpal } from "@/context/OpalContext";
import { formatPrice } from "@/lib/utils/format";
import type { Product } from "@/types";

interface ProductDetailsClientProps {
  initialProduct: Product;
  allProducts: Product[];
}

export function ProductDetailsClient({
  initialProduct,
  allProducts,
}: ProductDetailsClientProps) {
  const {
    locale,
    t,
    addToCart,
    startGiftForProduct,
    wishlist,
    toggleWishlist,
  } = useOpal();

  const [product, setProduct] = useState<Product>(initialProduct);
  const [products, setProducts] = useState<Product[]>(allProducts);

  const gallery = useMemo(() => {
    const imgs = [product.image_url, ...(product.gallery_images || [])].filter(
      Boolean
    );
    return Array.from(new Set(imgs));
  }, [product.image_url, product.gallery_images]);

  const [activeImage, setActiveImage] = useState<string>(
    gallery[0] || product.image_url
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<"details" | "more-info">("details");

  // Extensible variations state (empty when product has no variations yet)
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, string>
  >(() => {
    const init: Record<string, string> = {};
    for (const group of product.variations || []) {
      if (group.options[0]) init[group.id] = group.options[0].value;
    }
    return init;
  });

  // Sticky top Add-to-Cart bar state when user scrolls past primary CTA
  const primaryCtaRef = useRef<HTMLDivElement>(null);
  const stickyBarRef = useRef<HTMLDivElement>(null);
  const galleryEndRef = useRef<HTMLSpanElement>(null);
  const galleryStartRef = useRef<HTMLSpanElement>(null);
  const detailsTabRef = useRef<HTMLButtonElement>(null);
  const moreInfoTabRef = useRef<HTMLButtonElement>(null);
  const detailsPanelRef = useRef<HTMLDivElement>(null);
  const moreInfoPanelRef = useRef<HTMLDivElement>(null);

  const [showStickyBar, setShowStickyBar] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(106);

  useEffect(() => {
    setActiveImage(gallery[0] || product.image_url);
  }, [gallery, product.image_url]);

  // Measure sticky <header> height so sticky product bar sits cleanly below it
  useEffect(() => {
    const headerEl = document.querySelector("header");
    if (!headerEl) return;
    const updateHeight = () => {
      setHeaderHeight(Math.round(headerEl.getBoundingClientRect().height));
    };
    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(headerEl);
    return () => ro.disconnect();
  }, []);

  // Watch primary Add-to-Cart row via IntersectionObserver
  useEffect(() => {
    const el = primaryCtaRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const scrolledPast =
          !entry.isIntersecting && entry.boundingClientRect.top < headerHeight + 20;
        setShowStickyBar(scrolledPast);
      },
      {
        root: null,
        rootMargin: `-${headerHeight}px 0px 0px 0px`,
        threshold: 0,
      }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [headerHeight]);

  // Move focus cleanly if sticky bar hides while a control inside it had focus
  useEffect(() => {
    if (!showStickyBar && stickyBarRef.current?.contains(document.activeElement)) {
      primaryCtaRef.current
        ?.querySelector<HTMLElement>("button")
        ?.focus({ preventScroll: true });
    }
  }, [showStickyBar]);

  // Sync tab state with browser Find-in-Page (`beforematch`) on hidden="until-found" panels
  useEffect(() => {
    const detailsPanel = detailsPanelRef.current;
    const moreInfoPanel = moreInfoPanelRef.current;

    const onMatchDetails = () => setActiveTab("details");
    const onMatchMoreInfo = () => setActiveTab("more-info");

    detailsPanel?.addEventListener("beforematch", onMatchDetails);
    moreInfoPanel?.addEventListener("beforematch", onMatchMoreInfo);

    return () => {
      detailsPanel?.removeEventListener("beforematch", onMatchDetails);
      moreInfoPanel?.removeEventListener("beforematch", onMatchMoreInfo);
    };
  }, []);

  // Apply hidden="until-found" attribute cleanly on inactive panel
  useEffect(() => {
    const detailsEl = detailsPanelRef.current;
    const moreEl = moreInfoPanelRef.current;
    if (detailsEl) {
      if (activeTab === "details") detailsEl.removeAttribute("hidden");
      else detailsEl.setAttribute("hidden", "until-found");
    }
    if (moreEl) {
      if (activeTab === "more-info") moreEl.removeAttribute("hidden");
      else moreEl.setAttribute("hidden", "until-found");
    }
  }, [activeTab]);

  const reloadProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.products)) {
        setProducts(data.products);
        const refreshed = data.products.find(
          (p: Product) => p.id === product.id
        );
        if (refreshed) setProduct(refreshed);
      }
    } catch {
      // ignore
    }
  }, [product.id]);

  const name = locale === "ar" ? product.name_ar : product.name_en;
  const description =
    locale === "ar" ? product.description_ar : product.description_en;
  const wished = wishlist.includes(product.id);
  const categoryLabel = getCategoryDisplayLabel(product.category, locale);
  const genderLabel = translateOption(
    GENDER_OPTIONS,
    product.details?.gender,
    locale
  );

  // Price calculation supporting future variation price_delta
  const variationDelta = useMemo(() => {
    let delta = 0;
    for (const group of product.variations || []) {
      const val = selectedOptions[group.id];
      const opt = group.options.find((o) => o.value === val);
      if (opt?.price_delta) delta += opt.price_delta;
    }
    return delta;
  }, [product.variations, selectedOptions]);

  const effectivePrice = product.price + variationDelta;
  const formattedPrice = formatPrice(effectivePrice);

  const summarySpecs = useMemo(
    () => buildSummarySpecs(product.category, product.details || {}, locale),
    [product.category, product.details, locale]
  );

  const fullSpecRows = useMemo(
    () =>
      buildAllSpecRows(
        product.category,
        product.brand,
        product.sku || product.slug.toUpperCase(),
        formattedPrice,
        product.details || {},
        locale
      ),
    [product.category, product.brand, product.sku, product.slug, formattedPrice, product.details, locale]
  );

  const relatedProducts = useMemo(() => {
    return products
      .filter((p) => p.id !== product.id)
      .sort((a, b) => {
        const aScore =
          (a.category === product.category ? 2 : 0) +
          (a.brand === product.brand ? 1 : 0);
        const bScore =
          (b.category === product.category ? 2 : 0) +
          (b.brand === product.brand ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 4);
  }, [products, product.id, product.category, product.brand]);

  const handleAddToCart = () => {
    addToCart(
      product,
      quantity,
      Object.keys(selectedOptions).length > 0 ? selectedOptions : undefined
    );
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const isRtl = locale === "ar";
    const nextKey = isRtl ? "ArrowLeft" : "ArrowRight";
    const prevKey = isRtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === nextKey || e.key === prevKey || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const nextTab =
        e.key === "Home"
          ? "details"
          : e.key === "End"
            ? "more-info"
            : activeTab === "details"
              ? "more-info"
              : "details";
      setActiveTab(nextTab);
      (nextTab === "details" ? detailsTabRef : moreInfoTabRef).current?.focus();
    }
  };

  // Compact attribute badges for the sticky scroll bar (matches Screenshot 5)
  const stickySpecChips = useMemo(() => {
    const d = product.details || {};
    return [
      d.caseMaterial || d.material || d.fragranceType || d.presentation,
      d.dialColor || d.color || d.volume,
      d.caseSize || d.capacity || d.longevity,
    ].filter((v): v is string => Boolean(v));
  }, [product.details]);

  return (
    <div className="min-h-dvh flex flex-col ivory-marble-bg">
      <Navbar />

      {/* Sticky Top Add-to-Cart Bar on Scroll (matches Screenshot 5) */}
      <div
        ref={stickyBarRef}
        aria-hidden={!showStickyBar}
        style={{ top: `${headerHeight}px` }}
        className={`fixed inset-x-0 z-30 border-b border-[#D4AF37]/35 bg-[#F7F5EF]/98 backdrop-blur-md shadow-md transition-all duration-200 ${
          showStickyBar
            ? "visible opacity-100 translate-y-0"
            : "invisible opacity-0 -translate-y-2 pointer-events-none"
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={activeImage}
              alt=""
              className="hidden sm:block h-10 w-10 rounded-sm border border-[#E8E4DC] bg-[#F4F1EA] object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-[#1F1F1F] truncate">
                <span className="font-semibold text-[#08414A] me-1.5">
                  {product.brand}
                </span>
                <span>{name}</span>
                <span className="mx-2 text-[#B39252]">•</span>
                <span className="font-bold text-[#1F1F1F]">{formattedPrice}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 ms-auto">
            {product.variations && product.variations.length > 0 ? (
              <ProductVariations
                variations={product.variations}
                selected={selectedOptions}
                onSelect={(gid, val) =>
                  setSelectedOptions((prev) => ({ ...prev, [gid]: val }))
                }
                locale={locale}
                compact
              />
            ) : (
              stickySpecChips.length > 0 && (
                <div className="hidden md:flex items-center gap-1.5">
                  {stickySpecChips.map((chip) => (
                    <span
                      key={chip}
                      className="border border-[#E8E4DC] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#5C5A55]"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              )
            )}

            <button
              type="button"
              disabled={product.stock === 0}
              tabIndex={showStickyBar ? 0 : -1}
              onClick={handleAddToCart}
              className="inline-flex items-center justify-center gap-2 bg-[#08414A] px-5 py-2.5 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63] disabled:bg-[#D5D1C8] disabled:text-[#5C5A55] transition-colors"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>
                {product.stock === 0
                  ? t.featuredSection.outOfStock
                  : t.productPage.addToCart}
              </span>
            </button>
          </div>
        </div>
      </div>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-[#5C5A55]"
        >
          <Link href="/" className="hover:text-[#08414A] transition-colors">
            {t.productPage.home}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180 text-[#B39252]" />
          <Link
            href={`/#catalog`}
            className="hover:text-[#08414A] transition-colors"
          >
            {categoryLabel}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180 text-[#B39252]" />
          <span className="font-medium text-[#1F1F1F]">
            {product.brand} {name}
          </span>
        </nav>

        {/* Main 2-Column Product Details Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* LEFT COLUMN: Vertical Thumbnail Rail + Main Image (matches Screenshots 1 & 5) */}
          <div className="lg:col-span-6 flex flex-col-reverse sm:flex-row gap-3.5">
            {/* Thumbnail Rail */}
            <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible sm:w-20 shrink-0 pb-1 sm:pb-0">
              <span ref={galleryStartRef} className="sr-only" />
              {gallery.length > 1 && (
                <a
                  href="#gallery-end"
                  onClick={(e) => {
                    e.preventDefault();
                    galleryEndRef.current?.focus();
                  }}
                  className="sr-only focus:not-sr-only focus:text-[10px] focus:underline focus:text-[#08414A]"
                >
                  {t.productPage.skipToGalleryEnd}
                </a>
              )}

              {gallery.map((imgUrl, idx) => {
                const isSelected = activeImage === imgUrl;
                return (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    aria-label={`${t.productPage.selectImage} ${idx + 1}`}
                    aria-current={isSelected ? "true" : undefined}
                    className={`h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden bg-white border transition-all ${
                      isSelected
                        ? "border-[#08414A] ring-1 ring-[#08414A]"
                        : "border-[#E8E4DC] opacity-75 hover:opacity-100 hover:border-[#B39252]"
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${name} view ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}

              {gallery.length > 1 && (
                <span
                  id="gallery-end"
                  ref={galleryEndRef}
                  tabIndex={-1}
                  className="sr-only"
                >
                  End of gallery
                </span>
              )}
            </div>

            {/* Main Studio Display */}
            <div className="relative flex-1 aspect-square overflow-hidden border border-[#E8E4DC] bg-white shadow-xs">
              <img
                src={activeImage}
                alt={`${product.brand} ${name}`}
                className="h-full w-full object-cover"
                fetchPriority="high"
              />
              {product.badge && (
                <span className="absolute top-4 inset-s-4 bg-[#08414A] px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase">
                  {product.badge}
                </span>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Product Meta, Specs Summary, Price (JD), Qty & Add to Cart */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2 border-b border-[#E8E4DC] pb-4">
              <p className="text-xs font-medium tracking-wider text-[#5C5A55]">
                {t.productPage.sku}:{" "}
                <span className="text-[#1F1F1F]">
                  {product.sku || product.slug.toUpperCase()}
                </span>
              </p>

              <p className="text-xs font-semibold tracking-[0.22em] text-[#B39252] uppercase">
                {product.brand}
              </p>

              <h1 className="font-serif-luxury text-3xl sm:text-4xl font-semibold text-[#1F1F1F] leading-tight">
                {name}
              </h1>

              <p
                className={`text-xs font-semibold ${
                  product.stock === 0
                    ? "text-[#B42318]"
                    : product.stock <= 5
                      ? "text-[#B39252]"
                      : "text-[#0E5B63]"
                }`}
              >
                {product.stock === 0
                  ? t.featuredSection.outOfStock
                  : product.stock <= 5
                    ? t.featuredSection.lowStock.replace("{n}", String(product.stock))
                    : `${t.featuredSection.inStock} (${product.stock})`}
              </p>
            </div>

            {/* Quick Category-Specific Details Summary (Top/Heart/Base notes or Watch/Wallet specs) */}
            {summarySpecs.length > 0 && (
              <div className="space-y-1.5 border-b border-[#E8E4DC] pb-4 text-xs sm:text-sm">
                {summarySpecs.map((row) => (
                  <p key={row.label} className="text-[#46443F]">
                    <span className="font-semibold text-[#1F1F1F]">
                      {row.label}:
                    </span>{" "}
                    <span>{row.value}</span>
                  </p>
                ))}
              </div>
            )}

            {/* Price in Jordanian Dinar */}
            <div className="space-y-4">
              <p className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1F1F1F]">
                {formattedPrice}
              </p>

              {/* Future-ready Variations selector */}
              <ProductVariations
                variations={product.variations || []}
                selected={selectedOptions}
                onSelect={(gid, val) =>
                  setSelectedOptions((prev) => ({ ...prev, [gid]: val }))
                }
                locale={locale}
              />

              {/* Primary Quantity + Add to Cart Row (watched by IntersectionObserver) */}
              <div
                ref={primaryCtaRef}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                <div className="inline-flex h-12 items-center border border-[#D4AF37]/60 bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1 || product.stock === 0}
                    className="h-full px-3.5 text-[#1F1F1F] hover:bg-[#E8E4DC] disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-4 text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => Math.min(product.stock, q + 1))
                    }
                    disabled={quantity >= product.stock || product.stock === 0}
                    className="h-full px-3.5 text-[#1F1F1F] hover:bg-[#E8E4DC] disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stock === 0}
                  onClick={handleAddToCart}
                  className="flex-1 min-w-[200px] h-12 inline-flex items-center justify-center gap-2.5 bg-[#08414A] px-7 text-xs font-semibold tracking-[0.2em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63] disabled:bg-[#D5D1C8] disabled:text-[#5C5A55] transition-colors shadow-sm"
                >
                  <ShoppingBag className="h-4 w-4 text-[#D4AF37]" />
                  <span>
                    {product.stock === 0
                      ? t.featuredSection.outOfStock
                      : t.productPage.addToCart}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={t.header.wishlist}
                  aria-pressed={wished}
                  className={`inline-flex h-12 w-12 items-center justify-center border transition-colors ${
                    wished
                      ? "border-[#08414A] bg-[#08414A] text-[#D4AF37]"
                      : "border-[#E8E4DC] bg-white text-[#1F1F1F] hover:border-[#B39252]"
                  }`}
                >
                  <Heart
                    className="h-4 w-4"
                    fill={wished ? "currentColor" : "none"}
                  />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock === 0}
                onClick={() => startGiftForProduct(product)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 border border-[#B39252] bg-white px-6 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#8A6D35] uppercase hover:bg-[#B39252] hover:text-[#F7F5EF] disabled:opacity-45 transition-colors"
              >
                <Gift className="h-4 w-4" />
                <span>{t.productPage.giftPiece}</span>
              </button>
            </div>

            {/* Categories & Mini Trust Icons */}
            <div className="space-y-4 border-t border-[#E8E4DC] pt-4 text-xs text-[#5C5A55]">
              <p>
                <span className="font-semibold text-[#1F1F1F]">
                  {t.productPage.categories}:
                </span>{" "}
                <span>
                  {[categoryLabel, product.brand, genderLabel]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-[#0E5B63] shrink-0" />
                  <span>{t.productPage.codAvailable}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Gift className="h-4 w-4 text-[#B39252] shrink-0" />
                  <span>{t.productPage.giftWrapIncluded}</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#0E5B63] shrink-0" />
                  <span>{t.productPage.warrantyIncluded}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Centered Details & More Information Tabs (Screenshots 2 & 3) */}
        <section className="mt-14">
          <div
            role="tablist"
            aria-label={t.productPage.specifications}
            onKeyDown={handleTabKeyDown}
            className="flex justify-center gap-8 border-b border-[#E8E4DC]"
          >
            <button
              ref={detailsTabRef}
              id="tab-details"
              type="button"
              role="tab"
              aria-selected={activeTab === "details"}
              tabIndex={activeTab === "details" ? 0 : -1}
              onClick={() => setActiveTab("details")}
              className={`opal-tab-btn pb-3.5 text-sm font-medium tracking-wide transition-colors ${
                activeTab === "details"
                  ? "text-[#08414A]"
                  : "text-[#5C5A55] hover:text-[#1F1F1F]"
              }`}
            >
              {t.productPage.detailsTab}
            </button>

            <button
              ref={moreInfoTabRef}
              id="tab-more-info"
              type="button"
              role="tab"
              aria-selected={activeTab === "more-info"}
              tabIndex={activeTab === "more-info" ? 0 : -1}
              onClick={() => setActiveTab("more-info")}
              className={`opal-tab-btn pb-3.5 text-sm font-medium tracking-wide transition-colors ${
                activeTab === "more-info"
                  ? "text-[#08414A]"
                  : "text-[#5C5A55] hover:text-[#1F1F1F]"
              }`}
            >
              {t.productPage.moreInfoTab}
            </button>
          </div>

          {/* Note: border, padding, and background placed on inner wrapper per hidden=until-found guidance */}
          <div className="mt-6">
            <div
              ref={detailsPanelRef}
              role="tabpanel"
              aria-labelledby="tab-details"
              tabIndex={activeTab === "details" ? 0 : undefined}
            >
              <div className="rounded-sm border border-[#E8E4DC] bg-white p-6 sm:p-8 space-y-5">
                <p className="text-sm sm:text-base leading-relaxed text-[#46443F]">
                  {description}
                </p>

                {summarySpecs.length > 0 && (
                  <ul className="list-disc ps-5 space-y-1.5 text-sm text-[#46443F]">
                    {summarySpecs.map((item) => (
                      <li key={item.label}>
                        <span className="font-semibold text-[#1F1F1F]">
                          {item.label}:
                        </span>{" "}
                        {item.value}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div
              ref={moreInfoPanelRef}
              role="tabpanel"
              aria-labelledby="tab-more-info"
              tabIndex={activeTab === "more-info" ? 0 : undefined}
            >
              <div
                tabIndex={0}
                role="region"
                aria-label={t.productPage.moreInfoTab}
                className="overflow-x-auto rounded-sm border border-[#E8E4DC] bg-white"
              >
                <table className="w-full text-start text-sm">
                  <tbody className="divide-y divide-[#E8E4DC]">
                    {fullSpecRows.map((row) => (
                      <tr key={row.label} className="hover:bg-[#F7F5EF]/50">
                        <th
                          scope="row"
                          className="w-2/5 sm:w-1/3 px-6 py-3.5 text-start font-semibold text-[#1F1F1F] bg-[#F7F5EF]/40"
                        >
                          {row.label}
                        </th>
                        <td className="px-6 py-3.5 text-[#46443F]">
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Curated Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 border-t border-[#D4AF37]/30 pt-12">
            <h2 className="font-serif-luxury text-xl sm:text-2xl font-medium tracking-[0.18em] text-[#1F1F1F] uppercase mb-6">
              {t.productPage.relatedTitle}
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
              {relatedProducts.map((rel) => {
                const relName = locale === "ar" ? rel.name_ar : rel.name_en;
                return (
                  <Link
                    key={rel.id}
                    href={`/products/${rel.slug}`}
                    className="group border border-[#E8E4DC] bg-white transition-shadow hover:shadow-md"
                  >
                    <div className="aspect-square overflow-hidden bg-[#F4F1EA]">
                      <img
                        src={rel.image_url}
                        alt={`${rel.brand} ${relName}`}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-4">
                      <p className="text-[10px] font-semibold tracking-[0.18em] text-[#5C5A55] uppercase">
                        {rel.brand}
                      </p>
                      <p className="mt-1 font-serif-luxury text-base font-medium text-[#1F1F1F] group-hover:text-[#0E5B63] line-clamp-1">
                        {relName}
                      </p>
                      <p className="mt-1.5 text-sm font-bold text-[#1F1F1F]">
                        {formatPrice(rel.price)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <footer className="mt-16 bg-[#052E35] text-[#E8E4DC] border-t border-[#D4AF37]/30 px-6 py-6">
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
      <CheckoutModal products={products} onOrderSuccess={reloadProducts} />
    </div>
  );
}
