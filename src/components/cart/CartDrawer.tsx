"use client";

import React, { useEffect, useRef } from "react";
import { Gift, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { formatPrice } from "@/lib/utils/format";
import type { Product } from "@/types";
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
      return product ? { ...item, product } : null;
    })
    .filter((x): x is { productId: number; quantity: number; product: Product } => x !== null);

  const subtotal = cartDetailed.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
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
      className="w-full max-w-lg rounded-sm bg-[#F7F5EF] p-0"
    >
      <div className="flex items-center justify-between border-b border-[#E8E4DC] bg-[#08414A] px-6 py-4 text-[#F7F5EF]">
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="h-5 w-5 text-[#D4AF37]" />
          <h1
            id="cart-dialog-title"
            className="font-serif-luxury text-lg font-semibold tracking-[0.14em] uppercase"
          >
            {t.cart.title}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setCartOpen(false)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-[#F7F5EF] hover:bg-[#0E5B63]"
          aria-label={t.checkout.close}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
        {cartDetailed.length === 0 ? (
          <div className="py-12 text-center space-y-4">
            <ShoppingBag className="mx-auto h-10 w-10 text-[#B39252]/70" strokeWidth={1.3} />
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
          <>
            <ul className="divide-y divide-[#E8E4DC]">
              {cartDetailed.map(({ product, quantity }) => {
                const name = locale === "ar" ? product.name_ar : product.name_en;
                return (
                  <li key={product.id} className="flex gap-4 py-4">
                    <img
                      src={product.image_url}
                      alt={`${product.brand} ${name}`}
                      className="h-20 w-20 shrink-0 rounded-sm border border-[#E8E4DC] bg-[#F4F1EA] object-cover"
                    />
                    <div className="flex flex-1 flex-col justify-between min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold tracking-[0.15em] text-[#5C5A55] uppercase">
                            {product.brand}
                          </p>
                          <p className="font-serif-luxury text-base font-medium text-[#1F1F1F]">
                            {name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(product.id)}
                          className="text-[#5C5A55] hover:text-[#B42318] p-1"
                          aria-label={`${t.cart.remove} ${name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <div className="inline-flex items-center rounded-sm border border-[#D4AF37]/40 bg-white">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, quantity - 1)}
                            className="px-2.5 py-1 text-[#1F1F1F] hover:bg-[#E8E4DC]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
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
                            className="px-2.5 py-1 text-[#1F1F1F] hover:bg-[#E8E4DC] disabled:opacity-40"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-[#1F1F1F]">
                          {formatPrice(product.price * quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Quick Gift Toggle */}
            <div className="rounded-sm border border-[#0E5B63]/30 bg-[#0E5B63]/5 p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={giftIntent}
                  onChange={(e) => setGiftIntent(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#08414A]"
                />
                <span className="text-xs leading-relaxed">
                  <span className="flex items-center gap-1.5 font-semibold text-[#08414A]">
                    <Gift className="h-4 w-4 text-[#B39252]" />
                    {t.checkout.giftToggle}
                  </span>
                  <span className="block mt-0.5 text-[#5C5A55]">
                    {t.checkout.giftSub}
                  </span>
                </span>
              </label>
            </div>
          </>
        )}
      </div>

      {cartDetailed.length > 0 && (
        <div className="border-t border-[#E8E4DC] bg-white px-6 py-5 space-y-4">
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-[#5C5A55]">
              <span>{t.cart.subtotal}</span>
              <span className="font-medium text-[#1F1F1F]">{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#5C5A55]">
              <span>{t.cart.shipping}</span>
              <span className="font-medium text-[#0E5B63]">{t.cart.complimentary}</span>
            </div>
            <div className="flex justify-between border-t border-[#E8E4DC] pt-2 text-base font-semibold text-[#1F1F1F]">
              <span>{t.cart.total}</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setCartOpen(false);
              setCheckoutOpen(true);
            }}
            className="w-full bg-[#B39252] py-3.5 text-xs font-semibold tracking-[0.2em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40] transition-colors"
          >
            {t.cart.checkout}
          </button>
        </div>
      )}
    </dialog>
  );
}
