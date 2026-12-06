"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Gift,
  Landmark,
  Lock,
  Minus,
  Package,
  Plus,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { ProductVariations } from "@/components/product/ProductVariations";
import { formatSelectedOptionsSummary } from "@/constants/payments";
import { formatPrice } from "@/lib/utils/format";
import type { Locale, Order, Product } from "@/types";

interface ManualOrderModalProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  locale: Locale;
  onCreated: (order: Order) => Promise<void> | void;
}

interface DraftLineItem {
  key: string;
  productId: number;
  quantity: number;
  selectedOptions?: Record<string, string>;
}

function getDefaultOptionsForProduct(
  product: Product | undefined
): Record<string, string> {
  if (!product?.variations?.length) return {};
  const defaults: Record<string, string> = {};
  for (const group of product.variations) {
    if (group.options[0]) {
      defaults[group.id] = group.options[0].value;
    }
  }
  return defaults;
}

function computeLineUnitPrice(
  product: Product,
  selectedOptions?: Record<string, string>
): number {
  let delta = 0;
  if (selectedOptions && product.variations?.length) {
    for (const group of product.variations) {
      const opt = group.options.find(
        (o) => o.value === selectedOptions[group.id]
      );
      if (opt?.price_delta) delta += opt.price_delta;
    }
  }
  return Math.max(0, product.price + delta);
}

export function ManualOrderModal({
  open,
  onClose,
  products,
  locale,
  onCreated,
}: ManualOrderModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isAr = locale === "ar";

  const firstInStock = useMemo(
    () => products.find((p) => p.stock > 0) ?? products[0],
    [products]
  );

  // Picker state
  const [selectedProductId, setSelectedProductId] = useState<number>(
    firstInStock?.id ?? 0
  );
  const [pickerOptions, setPickerOptions] = useState<Record<string, string>>(
    () => getDefaultOptionsForProduct(firstInStock)
  );
  const [pickerQty, setPickerQty] = useState(1);
  const [lineItems, setLineItems] = useState<DraftLineItem[]>([]);

  // Customer & delivery fields
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [shippingCity, setShippingCity] = useState("Amman");
  const [shippingCountry, setShippingCountry] = useState("Jordan");

  // Gift fields
  const [isGift, setIsGift] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [recipientCity, setRecipientCity] = useState("Amman");
  const [recipientCountry, setRecipientCountry] = useState("Jordan");
  const [giftMessage, setGiftMessage] = useState("");
  const [giftWrap, setGiftWrap] = useState(true);

  // Payment & fulfillment fields
  const [paymentMethod, setPaymentMethod] = useState<"cliq" | "cod">("cliq");
  const [initialStatus, setInitialStatus] = useState<"confirmed" | "pending">(
    "confirmed"
  );
  const [shippingFeeStr, setShippingFeeStr] = useState("0");
  const [cliqReference, setCliqReference] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      setError(null);
      if (firstInStock && !products.some((p) => p.id === selectedProductId)) {
        setSelectedProductId(firstInStock.id);
        setPickerOptions(getDefaultOptionsForProduct(firstInStock));
      }
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open, firstInStock, products, selectedProductId]);

  useEffect(() => {
    if (isGift && paymentMethod === "cod") {
      setPaymentMethod("cliq");
    }
  }, [isGift, paymentMethod]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId),
    [products, selectedProductId]
  );

  const usedQtyByProduct = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of lineItems) {
      map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
    }
    return map;
  }, [lineItems]);

  const remainingForSelected = selectedProduct
    ? Math.max(
        0,
        selectedProduct.stock - (usedQtyByProduct.get(selectedProduct.id) ?? 0)
      )
    : 0;

  const handleSelectProduct = (nextId: number) => {
    setSelectedProductId(nextId);
    const prod = products.find((p) => p.id === nextId);
    setPickerOptions(getDefaultOptionsForProduct(prod));
    setPickerQty(1);
    setError(null);
  };

  const handleAddLineItem = () => {
    setError(null);
    if (!selectedProduct) return;
    if (remainingForSelected <= 0) {
      setError(
        isAr
          ? "لا توجد كمية إضافية متوفرة من هذا المنتج."
          : "No remaining stock available for the selected product."
      );
      return;
    }

    const safeQty = Math.min(
      remainingForSelected,
      Math.max(1, Math.trunc(pickerQty || 1))
    );
    const hasVars = (selectedProduct.variations?.length ?? 0) > 0;
    const cleanOptions = hasVars
      ? { ...getDefaultOptionsForProduct(selectedProduct), ...pickerOptions }
      : undefined;
    const optsKey = cleanOptions
      ? JSON.stringify(Object.entries(cleanOptions).sort())
      : "";
    const lineKey = `${selectedProduct.id}::${optsKey}`;

    setLineItems((prev) => {
      const existing = prev.find((it) => it.key === lineKey);
      if (existing) {
        return prev.map((it) =>
          it.key === lineKey
            ? { ...it, quantity: it.quantity + safeQty }
            : it
        );
      }
      return [
        ...prev,
        {
          key: lineKey,
          productId: selectedProduct.id,
          quantity: safeQty,
          selectedOptions: cleanOptions,
        },
      ];
    });
    setPickerQty(1);
  };

  const updateLineQty = (key: string, delta: number) => {
    setLineItems((prev) =>
      prev
        .map((it) => {
          if (it.key !== key) return it;
          const prod = products.find((p) => p.id === it.productId);
          const otherUsed = prev
            .filter((o) => o.productId === it.productId && o.key !== key)
            .reduce((s, o) => s + o.quantity, 0);
          const maxQty = Math.max(0, (prod?.stock ?? 0) - otherUsed);
          const nextQty = Math.min(maxQty, it.quantity + delta);
          return { ...it, quantity: nextQty };
        })
        .filter((it) => it.quantity > 0)
    );
  };

  const removeLineItem = (key: string) => {
    setLineItems((prev) => prev.filter((it) => it.key !== key));
  };

  const resolvedLines = useMemo(() => {
    return lineItems
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        const unitPrice = computeLineUnitPrice(product, item.selectedOptions);
        return { ...item, product, unitPrice };
      })
      .filter(
        (
          x
        ): x is DraftLineItem & {
          product: Product;
          unitPrice: number;
        } => x !== null
      );
  }, [lineItems, products]);

  const subtotal = resolvedLines.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const parsedShipping = Number(shippingFeeStr);
  const shippingFee =
    Number.isFinite(parsedShipping) && parsedShipping >= 0 ? parsedShipping : 0;
  const total = subtotal + shippingFee;

  const resetForm = () => {
    setLineItems([]);
    setCustomerName("");
    setCustomerEmail("");
    setCustomerPhone("");
    setShippingAddress("");
    setShippingCity("Amman");
    setShippingCountry("Jordan");
    setIsGift(false);
    setRecipientName("");
    setRecipientPhone("");
    setRecipientAddress("");
    setRecipientCity("Amman");
    setRecipientCountry("Jordan");
    setGiftMessage("");
    setGiftWrap(true);
    setPaymentMethod("cliq");
    setInitialStatus("confirmed");
    setShippingFeeStr("0");
    setCliqReference("");
    setNotes("");
    setError(null);
  };

  const handleClose = () => {
    dialogRef.current?.close();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (resolvedLines.length === 0) {
      setError(
        isAr
          ? "يرجى إضافة قطعة واحدة على الأقل إلى الطلب."
          : "Please add at least one product to the order."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: resolvedLines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            ...(l.selectedOptions && Object.keys(l.selectedOptions).length > 0
              ? { selectedOptions: l.selectedOptions }
              : {}),
          })),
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
          paymentMethod: isGift ? "cliq" : paymentMethod,
          status: initialStatus,
          shippingFee,
          cliqReference: cliqReference.trim(),
          notes: notes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create manual order.");
        return;
      }

      resetForm();
      dialogRef.current?.close();
      onClose();
      await onCreated(data.order);
    } catch {
      setError(
        isAr
          ? "حدث خطأ في الشبكة أثناء إنشاء الطلب."
          : "Network error while creating manual order."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="manual-order-modal-title"
      closedby="closerequest"
      onClose={onClose}
      className="w-full max-w-3xl bg-[#F7F5EF] p-0"
    >
      <div className="flex items-center justify-between border-b border-[#D4AF37]/30 bg-[#08414A] px-6 py-4 text-[#F7F5EF]">
        <div>
          <h1
            id="manual-order-modal-title"
            className="font-serif-luxury text-lg font-semibold tracking-[0.14em] uppercase"
          >
            {isAr ? "إنشاء طلب يدوي" : "Create Manual Order"}
          </h1>
          <p className="text-[11px] text-[#E8E4DC]/80">
            {isAr
              ? "لتسجيل طلبات CliQ المؤكدة عبر واتساب أو الطلبات اليدوية مع خصم المخزون تلقائياً"
              : "Record verified WhatsApp CliQ transfers or manual COD orders with atomic stock deduction"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="p-1 text-[#F7F5EF] hover:bg-[#0E5B63]"
          aria-label={isAr ? "إغلاق" : "Close"}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="overflow-y-auto p-6 space-y-5 text-xs"
      >
        {/* 1. Product Picker & Order Line Items */}
        <fieldset className="rounded-lg border border-[#E8E4DC] bg-white p-4 space-y-3.5">
          <legend className="px-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#08414A] flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5 text-[#B39252]" />
            <span>{isAr ? "1. اختيار المنتجات" : "1. Select Products"}</span>
          </legend>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-7">
              <label
                htmlFor="mo-product"
                className="block font-semibold uppercase mb-1"
              >
                {isAr ? "المنتج من المخزون" : "Inventory Piece"}
              </label>
              <select
                id="mo-product"
                value={selectedProductId}
                onChange={(e) => handleSelectProduct(Number(e.target.value))}
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
              >
                {products.map((p) => {
                  const pName = isAr ? p.name_ar : p.name_en;
                  const rem = Math.max(
                    0,
                    p.stock - (usedQtyByProduct.get(p.id) ?? 0)
                  );
                  return (
                    <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                      {p.brand} — {pName} ({formatPrice(p.price)}) ·{" "}
                      {p.stock <= 0
                        ? isAr
                          ? "نفذت الكمية"
                          : "Out of stock"
                        : `${rem} ${isAr ? "متوفر" : "available"}`}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="mo-qty"
                className="block font-semibold uppercase mb-1"
              >
                {isAr ? "الكمية" : "Qty"}
              </label>
              <input
                id="mo-qty"
                type="number"
                min={1}
                max={Math.max(1, remainingForSelected)}
                value={pickerQty}
                onChange={(e) =>
                  setPickerQty(
                    Math.max(1, Number.parseInt(e.target.value || "1", 10))
                  )
                }
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm text-center"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="button"
                disabled={!selectedProduct || remainingForSelected <= 0}
                onClick={handleAddLineItem}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-sm bg-[#08414A] px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#F7F5EF] hover:bg-[#0E5B63] disabled:opacity-50 transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>{isAr ? "إضافة قطعة" : "Add Piece"}</span>
              </button>
            </div>
          </div>

          {/* Dynamic ProductVariations picker when selected product has variations */}
          {selectedProduct && selectedProduct.variations?.length > 0 && (
            <div className="rounded-sm border border-[#D4AF37]/35 bg-[#F7F5EF] p-3 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#08414A]">
                {isAr ? "خيارات المنتج" : "Product Variations"}
              </p>
              <ProductVariations
                variations={selectedProduct.variations}
                selected={pickerOptions}
                onSelect={(groupId, value) =>
                  setPickerOptions((prev) => ({ ...prev, [groupId]: value }))
                }
                locale={locale}
              />
            </div>
          )}

          {/* Added Line Items List */}
          {resolvedLines.length > 0 ? (
            <ul className="divide-y divide-[#E8E4DC] rounded-sm border border-[#E8E4DC]">
              {resolvedLines.map((line) => {
                const name = isAr
                  ? line.product.name_ar
                  : line.product.name_en;
                const optsText = formatSelectedOptionsSummary(
                  line.product,
                  line.selectedOptions,
                  locale
                );
                return (
                  <li
                    key={line.key}
                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={line.product.image_url}
                        alt={name}
                        className="h-10 w-10 rounded border border-[#E8E4DC] object-cover bg-[#F4F1EA]"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1F1F1F] truncate">
                          <span className="text-[10px] uppercase tracking-wider text-[#B39252] me-1.5">
                            {line.product.brand}
                          </span>
                          {name}
                        </p>
                        {optsText && (
                          <p className="text-[11px] text-[#0E5B63]">{optsText}</p>
                        )}
                        <p className="text-[11px] text-[#5C5A55]">
                          {formatPrice(line.unitPrice)} × {line.quantity}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="inline-flex items-center border border-[#E8E4DC] bg-[#F7F5EF]">
                        <button
                          type="button"
                          onClick={() => updateLineQty(line.key, -1)}
                          className="p-1.5 hover:bg-[#E8E4DC]"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2.5 font-semibold tabular-nums">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateLineQty(line.key, 1)}
                          className="p-1.5 hover:bg-[#E8E4DC]"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <span className="font-bold text-[#08414A] tabular-nums min-w-[78px] text-end">
                        {formatPrice(line.unitPrice * line.quantity)}
                      </span>

                      <button
                        type="button"
                        onClick={() => removeLineItem(line.key)}
                        className="p-1.5 text-[#B42318] hover:bg-red-50 rounded"
                        aria-label={`Remove ${name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-sm bg-[#F7F5EF] px-3.5 py-3 text-center text-[#5C5A55]">
              {isAr
                ? "لم تتم إضافة أي قطع بعد. اختر منتجاً أعلاه واضغط إضافة قطعة."
                : "No items added yet. Pick a piece above and click Add Piece."}
            </p>
          )}
        </fieldset>

        {/* 2. Customer & Delivery Details */}
        <fieldset className="rounded-lg border border-[#E8E4DC] bg-white p-4 space-y-3">
          <legend className="px-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#08414A]">
            {isAr ? "2. بيانات العميل والتوصيل" : "2. Customer & Delivery Details"}
          </legend>
          <p className="text-[11px] text-[#5C5A55]">
            {isAr
              ? "إذا تطابق البريد الإلكتروني مع حساب عضو مسجل في أوبال بريفيه، سيتم ربط الطلب وإضافة النقاط تلقائياً."
              : "If the email matches an existing Opal Privé member, the order will automatically link to their account and award loyalty points."}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mo-name" className="block font-semibold uppercase mb-1">
                {isAr ? "اسم العميل *" : "Customer Name *"}
              </label>
              <input
                id="mo-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mo-email" className="block font-semibold uppercase mb-1">
                {isAr ? "البريد الإلكتروني *" : "Email Address *"}
              </label>
              <input
                id="mo-email"
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mo-phone" className="block font-semibold uppercase mb-1">
                {isAr ? "رقم الهاتف *" : "Phone Number *"}
              </label>
              <input
                id="mo-phone"
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mo-country" className="block font-semibold uppercase mb-1">
                {isAr ? "الدولة" : "Country"}
              </label>
              <input
                id="mo-country"
                type="text"
                value={shippingCountry}
                onChange={(e) => setShippingCountry(e.target.value)}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mo-city" className="block font-semibold uppercase mb-1">
                {isAr ? "المدينة" : "City"}
              </label>
              <input
                id="mo-city"
                type="text"
                value={shippingCity}
                onChange={(e) => setShippingCity(e.target.value)}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mo-addr" className="block font-semibold uppercase mb-1">
                {isAr ? "العنوان التفصيلي *" : "Delivery Address *"}
              </label>
              <input
                id="mo-addr"
                type="text"
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </fieldset>

        {/* 3. Gift Options */}
        <fieldset className="rounded-lg border border-[#0E5B63]/30 bg-white p-4 space-y-3">
          <legend className="px-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#08414A]">
            {isAr ? "3. خيارات الإهداء (اختياري)" : "3. Gift Options (Optional)"}
          </legend>

          <label className="flex cursor-pointer items-center gap-2.5 font-semibold text-[#08414A]">
            <input
              type="checkbox"
              checked={isGift}
              onChange={(e) => setIsGift(e.target.checked)}
              className="h-4 w-4 accent-[#08414A]"
            />
            <Gift className="h-4 w-4 text-[#B39252]" />
            <span>
              {isAr
                ? "هذا الطلب هدية لشخص آخر (يُقفل الدفع عند الاستلام)"
                : "Send as a Gift to another recipient (locks COD; uses CliQ)"}
            </span>
          </label>

          {isGift && (
            <div className="space-y-3 border-t border-[#E8E4DC] pt-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mo-rec-name" className="block font-semibold uppercase mb-1">
                    {isAr ? "اسم المستلم *" : "Recipient Name *"}
                  </label>
                  <input
                    id="mo-rec-name"
                    type="text"
                    required={isGift}
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="mo-rec-phone" className="block font-semibold uppercase mb-1">
                    {isAr ? "هاتف المستلم *" : "Recipient Phone *"}
                  </label>
                  <input
                    id="mo-rec-phone"
                    type="tel"
                    required={isGift}
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="mo-rec-city" className="block font-semibold uppercase mb-1">
                    {isAr ? "مدينة المستلم" : "Recipient City"}
                  </label>
                  <input
                    id="mo-rec-city"
                    type="text"
                    value={recipientCity}
                    onChange={(e) => setRecipientCity(e.target.value)}
                    className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="mo-rec-country" className="block font-semibold uppercase mb-1">
                    {isAr ? "دولة المستلم" : "Recipient Country"}
                  </label>
                  <input
                    id="mo-rec-country"
                    type="text"
                    value={recipientCountry}
                    onChange={(e) => setRecipientCountry(e.target.value)}
                    className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="mo-rec-addr" className="block font-semibold uppercase mb-1">
                  {isAr ? "عنوان المستلم *" : "Recipient Address *"}
                </label>
                <input
                  id="mo-rec-addr"
                  type="text"
                  required={isGift}
                  value={recipientAddress}
                  onChange={(e) => setRecipientAddress(e.target.value)}
                  className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="mo-gift-msg" className="block font-semibold uppercase mb-1">
                  {isAr ? "رسالة بطاقة الإهداء" : "Gift Card Message"}
                </label>
                <textarea
                  id="mo-gift-msg"
                  rows={2}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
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
                <span>
                  {isAr
                    ? "تضمين تغليف صندوق أوبال الرخامي المجاني"
                    : "Include signature Opal marble gift box & ribbon"}
                </span>
              </label>
            </div>
          )}
        </fieldset>

        {/* 4. Payment Method, Status & CliQ Reference */}
        <fieldset className="rounded-lg border border-[#E8E4DC] bg-white p-4 space-y-3">
          <legend className="px-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#08414A]">
            {isAr ? "4. الدفع والحالة والمرجع" : "4. Payment, Status & Reference"}
          </legend>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label
              className={`flex cursor-pointer items-center gap-2.5 rounded-sm border p-3 ${
                paymentMethod === "cliq" || isGift
                  ? "border-[#08414A] bg-[#08414A]/5"
                  : "border-[#E8E4DC]"
              }`}
            >
              <input
                type="radio"
                name="manualPaymentMethod"
                value="cliq"
                checked={paymentMethod === "cliq" || isGift}
                onChange={() => setPaymentMethod("cliq")}
                className="accent-[#08414A]"
              />
              <Landmark className="h-4 w-4 text-[#0E5B63]" />
              <span className="font-semibold text-[#1F1F1F]">
                {isAr ? "تحويل CliQ" : "CliQ Transfer"}
              </span>
            </label>

            <label
              className={`flex items-center gap-2.5 rounded-sm border p-3 ${
                isGift
                  ? "cursor-not-allowed border-[#E8E4DC] bg-[#F4F1EA] opacity-60"
                  : paymentMethod === "cod"
                    ? "cursor-pointer border-[#08414A] bg-[#08414A]/5"
                    : "cursor-pointer border-[#E8E4DC]"
              }`}
            >
              <input
                type="radio"
                name="manualPaymentMethod"
                value="cod"
                disabled={isGift}
                checked={!isGift && paymentMethod === "cod"}
                onChange={() => !isGift && setPaymentMethod("cod")}
                className="accent-[#08414A]"
              />
              {isGift ? (
                <Lock className="h-4 w-4 text-[#B42318]" />
              ) : (
                <Truck className="h-4 w-4 text-[#B39252]" />
              )}
              <span className="font-semibold text-[#1F1F1F]">
                {isAr ? "الدفع عند الاستلام (COD)" : "Cash on Delivery (COD)"}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="mo-status" className="block font-semibold uppercase mb-1">
                {isAr ? "الحالة الأولية" : "Initial Status"}
              </label>
              <select
                id="mo-status"
                value={initialStatus}
                onChange={(e) =>
                  setInitialStatus(e.target.value as "confirmed" | "pending")
                }
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
              >
                <option value="confirmed">
                  {isAr ? "مؤكد (Confirmed)" : "Confirmed"}
                </option>
                <option value="pending">
                  {isAr ? "قيد الانتظار (Pending)" : "Pending"}
                </option>
              </select>
            </div>

            <div>
              <label htmlFor="mo-shipping" className="block font-semibold uppercase mb-1">
                {isAr ? "رسوم التوصيل (JD)" : "Shipping Fee (JD)"}
              </label>
              <input
                id="mo-shipping"
                type="number"
                min={0}
                step="0.5"
                value={shippingFeeStr}
                onChange={(e) => setShippingFeeStr(e.target.value)}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mo-cliq-ref" className="block font-semibold uppercase mb-1">
                {isAr ? "مرجع تحويل CliQ" : "CliQ Reference"}
              </label>
              <input
                id="mo-cliq-ref"
                type="text"
                value={cliqReference}
                onChange={(e) => setCliqReference(e.target.value)}
                placeholder="CLIQ-REF-..."
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mo-notes" className="block font-semibold uppercase mb-1">
              {isAr ? "ملاحظات الإدارة / التحقق" : "Admin Verification Notes"}
            </label>
            <textarea
              id="mo-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                isAr
                  ? "مثال: تم التحقق من إيصال تحويل CliQ عبر واتساب..."
                  : "e.g., Verified CliQ transfer screenshot on WhatsApp..."
              }
              className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
            />
          </div>
        </fieldset>

        {/* Live Total Summary */}
        <div className="rounded-lg border border-[#D4AF37]/50 bg-white p-4 space-y-1.5 text-sm">
          <div className="flex justify-between text-[#5C5A55]">
            <span>{isAr ? "المجموع الفرعي" : "Subtotal"}</span>
            <span className="tabular-nums">{formatPrice(subtotal)}</span>
          </div>
          <div className="flex justify-between text-[#5C5A55]">
            <span>{isAr ? "رسوم التوصيل" : "Shipping Fee"}</span>
            <span className="tabular-nums">{formatPrice(shippingFee)}</span>
          </div>
          <div className="flex justify-between border-t border-[#E8E4DC] pt-2 text-base font-bold text-[#08414A]">
            <span>{isAr ? "الإجمالي" : "Total"}</span>
            <span className="tabular-nums">{formatPrice(total)}</span>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-sm bg-[#FEF3F2] px-4 py-2.5 text-xs text-[#B42318]"
          >
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg border border-[#E8E4DC] bg-white px-4 py-2.5 text-xs font-semibold text-[#5C5A55] hover:text-[#1F1F1F]"
          >
            {isAr ? "إلغاء" : "Cancel"}
          </button>
          <button
            type="submit"
            disabled={submitting || resolvedLines.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-[#B39252] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#F7F5EF] hover:bg-[#9F7E40] disabled:opacity-50 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>
              {submitting
                ? isAr
                  ? "جارٍ الإنشاء..."
                  : "Creating..."
                : isAr
                  ? `إنشاء الطلب (${formatPrice(total)})`
                  : `Create Order (${formatPrice(total)})`}
            </span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
