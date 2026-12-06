"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Gift,
  Heart,
  ShoppingBag,
  Star,
} from "lucide-react";
import { useOpal } from "@/context/OpalContext";
import { formatPrice } from "@/lib/utils/format";
import {
  getFeaturedProducts,
  hasRequiredVariations,
} from "@/lib/utils/product";
import type { Product } from "@/types";

interface FeaturedProductsProps {
  products: Product[];
}

export function FeaturedProducts({ products }: FeaturedProductsProps) {
  const {
    locale,
    t,
    wishlist,
    toggleWishlist,
    addToCart,
    startGiftForProduct,
  } = useOpal();

  const featuredProducts = getFeaturedProducts(products);

  // Do not render an empty section or orphan heading when zero products are featured
  if (featuredProducts.length === 0) {
    return null;
  }

  const DirectionalArrow = locale === "ar" ? ArrowLeft : ArrowRight;

  const gridColsClass =
    featuredProducts.length === 1
      ? "grid-cols-1 max-w-sm mx-auto"
      : featuredProducts.length === 2
        ? "grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto"
        : featuredProducts.length === 3
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

  return (
    <section
      id="featured-products"
      aria-labelledby="featured-products-heading"
      className="border-b border-[#D4AF37]/25 bg-gradient-to-b from-[#F7F5EF] via-[#FBF9F4] to-[#F7F5EF]"
    >
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="text-center mb-10">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.26em] text-[#9C7B3E] uppercase">
            <Star className="h-3 w-3 text-[#D4AF37]" fill="currentColor" aria-hidden="true" />
            <span>{t.featuredShowcase.eyebrow}</span>
            <Star className="h-3 w-3 text-[#D4AF37]" fill="currentColor" aria-hidden="true" />
          </p>
          <h2
            id="featured-products-heading"
            className="mt-2.5 font-serif-luxury text-2xl sm:text-3xl font-medium tracking-[0.2em] text-[#1F1F1F] uppercase"
          >
            {t.featuredShowcase.title}
          </h2>
          <p className="mt-2 text-[11px] font-medium tracking-[0.22em] text-[#5C5A55] uppercase">
            {t.featuredShowcase.subtitle}
          </p>
          <div
            className="mx-auto mt-4 h-px w-16 bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"
            aria-hidden="true"
          />
        </div>

        <div className={`grid ${gridColsClass} gap-5`}>
          {featuredProducts.map((product) => {
            const name = locale === "ar" ? product.name_ar : product.name_en;
            const description =
              locale === "ar" ? product.description_ar : product.description_en;
            const wished = wishlist.includes(product.id);
            const requiresOptions = hasRequiredVariations(product);
            const productHref = `/products/${product.slug}`;

            return (
              <article
                key={product.id}
                className="group flex flex-col border border-[#D4AF37]/30 bg-white transition-all duration-300 hover:border-[#D4AF37]/75 hover:shadow-xl"
              >
                <div
                  className="h-[2px] w-full bg-gradient-to-r from-[#08414A] via-[#D4AF37] to-[#08414A] opacity-80"
                  aria-hidden="true"
                />

                <div className="relative aspect-square overflow-hidden bg-[#F4F1EA]">
                  <Link
                    href={productHref}
                    className="block h-full w-full text-start"
                    aria-label={`${t.featuredSection.quickView}: ${product.brand} ${name}`}
                  >
                    <img
                      src={product.image_url}
                      alt={`${product.brand} ${name}`}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </Link>

                  <span className="pointer-events-none absolute top-3 inset-s-3 inline-flex items-center gap-1 bg-[#08414A]/95 px-2.5 py-1 text-[9px] font-semibold tracking-[0.16em] text-[#D4AF37] uppercase shadow-xs">
                    <Star className="h-2.5 w-2.5" fill="currentColor" aria-hidden="true" />
                    <span>{product.badge ?? t.featuredShowcase.featuredBadge}</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-pressed={wished}
                    className={`absolute top-3 inset-e-3 flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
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

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.2em] text-[#9C7B3E] uppercase">
                      {product.brand}
                    </p>
                    <Link
                      href={productHref}
                      className="mt-1.5 block text-start font-serif-luxury text-lg font-medium text-[#1F1F1F] hover:text-[#0E5B63] transition-colors line-clamp-1"
                    >
                      {name}
                    </Link>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5C5A55] line-clamp-2">
                      {description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#E8E4DC]/80">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-base font-bold text-[#08414A] tabular-nums">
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

                    <div className="mt-3.5 flex gap-2">
                      {product.stock === 0 ? (
                        <button
                          type="button"
                          disabled
                          className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#D5D1C8] py-2.5 px-3 text-[11px] font-semibold tracking-[0.16em] text-[#5C5A55] uppercase"
                        >
                          <span>{t.featuredSection.outOfStock}</span>
                        </button>
                      ) : requiresOptions ? (
                        <Link
                          href={productHref}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#08414A] py-2.5 px-3 text-[11px] font-semibold tracking-[0.16em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63] transition-colors"
                        >
                          <span>{t.featuredShowcase.selectOptions}</span>
                          <DirectionalArrow className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => addToCart(product, 1)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#B39252] py-2.5 px-3 text-[11px] font-semibold tracking-[0.16em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40] transition-colors"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t.featuredSection.addToCart}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => startGiftForProduct(product)}
                            title={t.featuredSection.sendAsGift}
                            aria-label={`${t.featuredSection.sendAsGift}: ${name}`}
                            className="inline-flex items-center justify-center border border-[#08414A]/30 bg-[#08414A]/5 px-2.5 text-[#08414A] hover:bg-[#08414A] hover:text-[#D4AF37] transition-colors"
                          >
                            <Gift className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-9 text-center">
          <button
            type="button"
            onClick={() =>
              document
                .getElementById("catalog")
                ?.scrollIntoView({ behavior: "smooth" })
            }
            className="inline-flex items-center gap-2 border border-[#08414A]/30 bg-white/80 px-6 py-2.5 text-[11px] font-semibold tracking-[0.2em] text-[#08414A] uppercase hover:border-[#08414A] hover:bg-[#08414A] hover:text-[#F7F5EF] transition-colors"
          >
            <span>{t.featuredShowcase.viewCollection}</span>
            <DirectionalArrow className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
