"use client";

import React, { useEffect, useRef } from "react";
import { Gift, Heart, ShoppingBag, X } from "lucide-react";
import { formatPrice } from "@/lib/utils/format";
import { useOpal } from "@/context/OpalContext";

export function QuickViewModal() {
  const {
    locale,
    t,
    quickViewProduct,
    setQuickViewProduct,
    addToCart,
    startGiftForProduct,
    wishlist,
    toggleWishlist,
  } = useOpal();

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (quickViewProduct && !dlg.open) {
      dlg.showModal();
    } else if (!quickViewProduct && dlg.open) {
      dlg.close();
    }
  }, [quickViewProduct]);

  const product = quickViewProduct;
  const name = product ? (locale === "ar" ? product.name_ar : product.name_en) : "";
  const desc = product
    ? locale === "ar"
      ? product.description_ar
      : product.description_en
    : "";
  const wished = product ? wishlist.includes(product.id) : false;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="quickview-title"
      closedby="any"
      onClose={() => setQuickViewProduct(null)}
      onClick={(e) => {
        if (e.target === dialogRef.current) setQuickViewProduct(null);
      }}
      className="w-full max-w-2xl bg-[#F7F5EF] p-0"
    >
      {product && (
        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="relative bg-[#F4F1EA]">
            <img
              src={product.image_url}
              alt={`${product.brand} ${name}`}
              className="aspect-square w-full h-full object-cover"
            />
            {product.badge && (
              <span className="absolute top-3 inset-s-3 bg-[#08414A] px-2.5 py-1 text-[10px] font-semibold tracking-widest text-[#F7F5EF] uppercase">
                {product.badge}
              </span>
            )}
          </div>

          <div className="flex flex-col justify-between p-6 space-y-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold tracking-[0.2em] text-[#B39252] uppercase">
                  {product.brand}
                </p>
                <button
                  type="button"
                  onClick={() => setQuickViewProduct(null)}
                  className="p-1 text-[#5C5A55] hover:text-[#1F1F1F]"
                  aria-label={t.checkout.close}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <h1
                id="quickview-title"
                className="mt-1 font-serif-luxury text-2xl font-semibold text-[#1F1F1F]"
              >
                {name}
              </h1>

              <p className="mt-3 text-xl font-bold text-[#08414A]">
                {formatPrice(product.price)}
              </p>

              <p className="mt-4 text-sm leading-relaxed text-[#5C5A55]">
                {desc}
              </p>

              <p className="mt-4 text-xs font-medium text-[#0E5B63]">
                {product.stock === 0
                  ? t.featuredSection.outOfStock
                  : product.stock <= 5
                    ? t.featuredSection.lowStock.replace("{n}", String(product.stock))
                    : `${t.featuredSection.inStock} (${product.stock})`}
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={product.stock === 0}
                  onClick={() => {
                    addToCart(product, 1);
                    setQuickViewProduct(null);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-[#B39252] py-3 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40] disabled:opacity-45 transition-colors"
                >
                  <ShoppingBag className="h-4 w-4" />
                  {product.stock === 0
                    ? t.featuredSection.outOfStock
                    : t.featuredSection.addToCart}
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className={`inline-flex h-11 w-11 items-center justify-center border transition-colors ${
                    wished
                      ? "border-[#08414A] bg-[#08414A] text-[#D4AF37]"
                      : "border-[#D4AF37]/50 bg-white text-[#1F1F1F] hover:border-[#08414A]"
                  }`}
                  aria-label={t.header.wishlist}
                >
                  <Heart className="h-4 w-4" fill={wished ? "currentColor" : "none"} />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock === 0}
                onClick={() => startGiftForProduct(product)}
                className="w-full inline-flex items-center justify-center gap-2 border border-[#08414A] bg-[#08414A]/5 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase hover:bg-[#08414A] hover:text-[#F7F5EF] disabled:opacity-45 transition-colors"
              >
                <Gift className="h-4 w-4 text-[#B39252]" />
                {t.featuredSection.sendAsGift}
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
