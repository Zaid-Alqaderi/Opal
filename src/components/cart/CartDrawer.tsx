"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { Gift, Lock, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { formatPrice } from "@/lib/utils/format";
import type { Product } from "@/types";
import { BrandLogo } from "@/components/common/BrandLogo";
import { useOpal } from "@/context/OpalContext";

interface CartDrawerProps {
  products: Product[];
}

export function CartDrawer({ products }: CartDrawerProps) {
  const {
    locale,
    t,
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    setCheckoutOpen,
    giftIntent,
    setGiftIntent,
  } = useOpal();

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (cartOpen && !dlg.open) {
      dlg.showModal();
    } else if (!cartOpen && dlg.open) {
      dlg.close();
    }
  }, [cartOpen]);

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

  const totalCount = cartDetailed.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartDetailed.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="cart-dialog-title"
      closedby="any"
      onClose={() => setCartOpen(false)}
      onClick={(e) => {
        if (e.target === dialogRef.current) setCartOpen(false);
      }}
      className="cart-drawer-dialog bg-[#F7F5EF] p-0"
    >
      {/* Top Header matching right-side cart reference */}
      <div className="flex items-center justify-between border-b border-[#E8E4DC] bg-white px-6 py-3.5 text-[#1F1F1F]">
        <div className="flex items-center gap-3">
          <BrandLogo surface="light" size="xs" locale={locale} />
          <div className="flex items-center gap-2 border-s border-[#E8E4DC] ps-3">
            <ShoppingBag className="h-4 w-4 text-[#08414A]" strokeWidth={1.7} />
            <h1
              id="cart-dialog-title"
              className="text-xs font-semibold tracking-[0.18em] text-[#1F1F1F] uppercase"
            >
              {totalCount}{" "}
              {totalCount === 1 ? t.cart.itemSingular : t.cart.itemPlural}
            </h1>
          </div>
        </div>
        <button
          type="button"
          autoFocus
          onClick={() => setCartOpen(false)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-[#1F1F1F] hover:bg-[#E8E4DC]"
          aria-label={t.checkout.close}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Items List */}
      <div className="flex-1 overflow-y-auto bg-white px-6 py-4 space-y-4">
        {cartDetailed.length === 0 ? (
          <div className="py-16 text-center space-y-4">
            <ShoppingBag
              className="mx-auto h-10 w-10 text-[#B39252]/70"
              strokeWidth={1.3}
            />
            <p className="text-sm text-[#5C5A55]">{t.cart.empty}</p>
            <button
              type="button"
              onClick={() => setCartOpen(false)}
              className="inline-flex items-center justify-center bg-[#08414A] px-6 py-2.5 text-xs font-medium tracking-[0.16em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63]"
            >
              {t.cart.continueShopping}
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[#E8E4DC]">
            {cartDetailed.map(({ product, quantity, selectedOptions, unitPrice }, idx) => {
              const name = locale === "ar" ? product.name_ar : product.name_en;
              const optionText = selectedOptions
                ? Object.values(selectedOptions).join(" / ")
                : [
                    product.details?.caseMaterial ||
                      product.details?.material ||
                      product.details?.fragranceType,
                    product.details?.dialColor ||
                      product.details?.color ||
                      product.details?.volume,
                  ]
                    .filter(Boolean)
                    .join(" / ");

              return (
                <li key={`${product.id}-${idx}`} className="flex gap-4 py-4">
                  <Link
                    href={`/products/${product.slug}`}
                    onClick={() => setCartOpen(false)}
                    className="shrink-0"
                  >
                    <img
                      src={product.image_url}
                      alt={`${product.brand} ${name}`}
                      className="h-24 w-20 rounded-sm border border-[#E8E4DC] bg-[#F4F1EA] object-cover"
                    />
                  </Link>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold tracking-[0.15em] text-[#1F1F1F] uppercase">
                          {product.brand}
                        </p>
                        <Link
                          href={`/products/${product.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="font-serif-luxury text-base font-medium text-[#1F1F1F] hover:text-[#0E5B63] block truncate"
                        >
                          {name}
                        </Link>
                        {optionText && (
                          <p className="mt-0.5 text-[11px] text-[#5C5A55] truncate">
                            {optionText}
                          </p>
                        )}
                        <p className="mt-0.5 text-[11px] text-[#5C5A55]">
                          {giftIntent ? t.cart.giftWrapYes : t.cart.giftWrapNo}
                        </p>
                      </div>

                      <div className="text-end shrink-0">
                        <span className="text-sm font-semibold text-[#B42318]">
                          {formatPrice(unitPrice * quantity)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 pt-3">
                      <div className="inline-flex items-center border border-[#D4AF37]/50 bg-[#F7F5EF]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.id, quantity - 1)}
                          className="px-2.5 py-1.5 text-[#1F1F1F] hover:bg-[#E8E4DC]"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-3 text-xs font-semibold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(
                              product.id,
                              Math.min(product.stock, quantity + 1)
                            )
                          }
                          disabled={quantity >= product.stock}
                          className="px-2.5 py-1.5 text-[#1F1F1F] hover:bg-[#E8E4DC] disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-[#5C5A55] underline underline-offset-4 hover:text-[#B42318]"
                        aria-label={`${t.cart.remove} ${name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t.cart.remove}</span>
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bottom Sticky Footer */}
      {cartDetailed.length > 0 && (
        <div className="border-t border-[#E8E4DC] bg-[#F7F5EF] px-6 py-5 space-y-4">
          <label className="flex cursor-pointer items-start gap-3 rounded-sm border border-[#0E5B63]/25 bg-white p-3">
            <input
              type="checkbox"
              checked={giftIntent}
              onChange={(e) => setGiftIntent(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#08414A]"
            />
            <span className="text-xs leading-snug">
              <span className="flex items-center gap-1.5 font-semibold text-[#08414A]">
                <Gift className="h-3.5 w-3.5 text-[#B39252]" />
                {t.checkout.giftToggle}
              </span>
              <span className="block mt-0.5 text-[11px] text-[#5C5A55]">
                {t.checkout.giftSub}
              </span>
            </span>
          </label>

          <div className="space-y-1 text-xs text-[#5C5A55]">
            <div className="flex justify-between">
              <span>{t.cart.shipping}</span>
              <span className="font-medium text-[#0E5B63]">
                {t.cart.complimentary}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setCartOpen(false);
              setCheckoutOpen(true);
            }}
            className="w-full inline-flex items-center justify-center gap-2.5 bg-[#08414A] py-4 px-5 text-xs font-semibold tracking-[0.2em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63] transition-colors shadow-md"
          >
            <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>
              {t.cart.checkout} • {formatPrice(subtotal)}
            </span>
          </button>
        </div>
      )}
    </dialog>
  );
}
