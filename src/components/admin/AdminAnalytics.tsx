"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BarChart3,
  Coins,
  CreditCard,
  Gift,
  Landmark,
  Layers,
  Package,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { getCategoryDisplayLabel } from "@/constants/productDetails";
import { formatPrice } from "@/lib/utils/format";
import type { Category, Locale, Order, OrderStatus, Product } from "@/types";

interface AdminAnalyticsProps {
  products: Product[];
  orders: Order[];
  locale: Locale;
  onQuickRestock: (product: Product, nextStock: number) => void;
  onEditProduct: (product: Product) => void;
  onOrderStatus: (orderId: number, status: OrderStatus) => void;
  onGoToOrders: () => void;
  onGoToInventory: () => void;
}

const STATUS_META: Record<
  OrderStatus,
  { labelEn: string; labelAr: string; color: string; pill: string }
> = {
  pending: {
    labelEn: "Pending",
    labelAr: "قيد الانتظار",
    color: "#D4AF37",
    pill: "bg-amber-50 text-amber-800 border-amber-200",
  },
  confirmed: {
    labelEn: "Confirmed",
    labelAr: "مؤكد",
    color: "#0E5B63",
    pill: "bg-teal-50 text-[#08414A] border-teal-200",
  },
  shipped: {
    labelEn: "Shipped",
    labelAr: "تم الشحن",
    color: "#2563EB",
    pill: "bg-blue-50 text-blue-800 border-blue-200",
  },
  delivered: {
    labelEn: "Delivered",
    labelAr: "تم التوصيل",
    color: "#15803D",
    pill: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  cancelled: {
    labelEn: "Cancelled",
    labelAr: "ملغي",
    color: "#B42318",
    pill: "bg-red-50 text-red-800 border-red-200",
  },
};

export function AdminAnalytics({
  products,
  orders,
  locale,
  onQuickRestock,
  onEditProduct,
  onOrderStatus,
  onGoToOrders,
  onGoToInventory,
}: AdminAnalyticsProps) {
  const analytics = useMemo(() => {
    const validOrders = orders.filter(
      (o) =>
        o.status !== "cancelled" &&
        o.payment_status !== "failed" &&
        o.payment_status !== "cancelled"
    );
    const totalRevenue = validOrders.reduce((s, o) => s + o.total, 0);
    const avgOrderValue =
      validOrders.length > 0 ? totalRevenue / validOrders.length : 0;

    const cliqOrders = validOrders.filter((o) => o.payment_method === "cliq");
    const codOrders = validOrders.filter((o) => o.payment_method === "cod");
    const visaOrders = validOrders.filter((o) => o.payment_method === "visa");
    const cliqRevenue = cliqOrders.reduce((s, o) => s + o.total, 0);
    const codRevenue = codOrders.reduce((s, o) => s + o.total, 0);
    const visaRevenue = visaOrders.reduce((s, o) => s + o.total, 0);

    const giftOrders = validOrders.filter((o) => o.is_gift === 1);
    const memberOrders = validOrders.filter((o) => o.is_guest === 0);

    const totalInventoryUnits = products.reduce((s, p) => s + p.stock, 0);
    const totalInventoryValue = products.reduce(
      (s, p) => s + p.price * p.stock,
      0
    );
    const lowStockProducts = products
      .filter((p) => p.stock <= 5)
      .sort((a, b) => a.stock - b.stock);

    const totalPointsIssued = validOrders.reduce(
      (s, o) => s + o.points_earned,
      0
    );
    const totalPointsRedeemed = validOrders.reduce(
      (s, o) => s + o.points_redeemed,
      0
    );
    const totalDiscountGiven = validOrders.reduce(
      (s, o) => s + o.discount_amount,
      0
    );

    // Status distribution
    const statusCounts: Record<OrderStatus, number> = {
      pending: 0,
      confirmed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    }

    // Category breakdown (catalog + sales from order_items)
    const productById = new Map<number, Product>();
    for (const p of products) productById.set(p.id, p);

    const categories: Category[] = ["watches", "perfumes", "wallets", "gifts"];
    const catMap = new Map<
      Category,
      { skuCount: number; stockUnits: number; stockValue: number; soldQty: number; salesRevenue: number }
    >();
    for (const c of categories) {
      catMap.set(c, {
        skuCount: 0,
        stockUnits: 0,
        stockValue: 0,
        soldQty: 0,
        salesRevenue: 0,
      });
    }
    for (const p of products) {
      const entry = catMap.get(p.category);
      if (entry) {
        entry.skuCount += 1;
        entry.stockUnits += p.stock;
        entry.stockValue += p.price * p.stock;
      }
    }

    const itemPerf = new Map<
      number,
      { productId: number; brand: string; name: string; image: string; qty: number; revenue: number }
    >();

    for (const o of validOrders) {
      for (const item of o.items || []) {
        const matched = productById.get(item.product_id);
        if (matched) {
          const entry = catMap.get(matched.category);
          if (entry) {
            entry.soldQty += item.quantity;
            entry.salesRevenue += item.unit_price * item.quantity;
          }
        }
        const prev = itemPerf.get(item.product_id);
        const displayName =
          locale === "ar" ? item.product_name_ar : item.product_name_en;
        if (prev) {
          prev.qty += item.quantity;
          prev.revenue += item.unit_price * item.quantity;
        } else {
          itemPerf.set(item.product_id, {
            productId: item.product_id,
            brand: item.brand,
            name: displayName,
            image: item.image_url,
            qty: item.quantity,
            revenue: item.unit_price * item.quantity,
          });
        }
      }
    }

    const categoryRows = categories.map((cat) => ({
      category: cat,
      label: getCategoryDisplayLabel(cat, locale),
      ...catMap.get(cat)!,
    }));

    const maxCategoryMetric = Math.max(
      1,
      ...categoryRows.map((c) =>
        totalRevenue > 0 ? c.salesRevenue : c.stockValue
      )
    );

    const topPerformers = Array.from(itemPerf.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4);

    // Conic gradient stops for Order Status donut chart
    const totalOrd = orders.length;
    let cumulativePct = 0;
    const donutStops: string[] = [];
    const statusOrder: OrderStatus[] = [
      "confirmed",
      "pending",
      "shipped",
      "delivered",
      "cancelled",
    ];
    for (const st of statusOrder) {
      const count = statusCounts[st];
      if (count <= 0 || totalOrd === 0) continue;
      const pct = (count / totalOrd) * 100;
      const start = cumulativePct;
      const end = cumulativePct + pct;
      donutStops.push(`${STATUS_META[st].color} ${start.toFixed(2)}% ${end.toFixed(2)}%`);
      cumulativePct = end;
    }

    const donutGradient =
      donutStops.length > 0
        ? `conic-gradient(${donutStops.join(", ")})`
        : "conic-gradient(#E8E4DC 0% 100%)";

    return {
      totalRevenue,
      avgOrderValue,
      cliqOrdersCount: cliqOrders.length,
      codOrdersCount: codOrders.length,
      visaOrdersCount: visaOrders.length,
      cliqRevenue,
      codRevenue,
      visaRevenue,
      giftOrdersCount: giftOrders.length,
      memberOrdersCount: memberOrders.length,
      validOrdersCount: validOrders.length,
      totalInventoryUnits,
      totalInventoryValue,
      lowStockProducts,
      totalPointsIssued,
      totalPointsRedeemed,
      totalDiscountGiven,
      statusCounts,
      statusOrder,
      categoryRows,
      maxCategoryMetric,
      topPerformers,
      donutGradient,
    };
  }, [products, orders, locale]);

  const cliqSharePct =
    analytics.validOrdersCount > 0
      ? Math.round((analytics.cliqOrdersCount / analytics.validOrdersCount) * 100)
      : 0;
  const codSharePct =
    analytics.validOrdersCount > 0
      ? Math.round((analytics.codOrdersCount / analytics.validOrdersCount) * 100)
      : 0;
  const visaSharePct =
    analytics.validOrdersCount > 0
      ? Math.max(0, 100 - cliqSharePct - codSharePct)
      : 0;
  const giftSharePct =
    analytics.validOrdersCount > 0
      ? Math.round((analytics.giftOrdersCount / analytics.validOrdersCount) * 100)
      : 0;
  const memberSharePct =
    analytics.validOrdersCount > 0
      ? Math.round((analytics.memberOrdersCount / analytics.validOrdersCount) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Executive KPI Cards */}
      <section
        aria-label={locale === "ar" ? "مؤشرات الأداء الرئيسية" : "Key Performance Metrics"}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* Revenue Card */}
        <div className="rounded-xl border border-[#D4AF37]/30 bg-gradient-to-br from-[#08414A] to-[#052E35] p-5 text-[#F7F5EF] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#D4AF37] uppercase">
              {locale === "ar" ? "صافي المبيعات" : "Net Revenue"}
            </span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-[#D4AF37]">
              <Coins className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif-luxury text-3xl font-bold tracking-tight">
            {formatPrice(analytics.totalRevenue)}
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3 text-[11px] text-[#E8E4DC]/85">
            <span>
              {locale === "ar" ? "متوسط الطلب" : "Avg. Order"}:{" "}
              <strong className="text-white">{formatPrice(analytics.avgOrderValue)}</strong>
            </span>
            <span className="text-[#D4AF37]">
              {analytics.validOrdersCount}{" "}
              {locale === "ar" ? "طلب فعال" : "active"}
            </span>
          </div>
        </div>

        {/* Orders & Fulfillment Card */}
        <div className="rounded-xl border border-[#E8E4DC] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#5C5A55] uppercase">
              {locale === "ar" ? "الطلبات والهدايا" : "Orders & Gifting"}
            </span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#08414A]/8 text-[#08414A]">
              <ShoppingBag className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif-luxury text-3xl font-bold text-[#1F1F1F]">
            {orders.length}
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-[#E8E4DC] pt-3 text-[11px] text-[#5C5A55]">
            <span className="inline-flex items-center gap-1">
              <Gift className="h-3.5 w-3.5 text-[#B39252]" />
              {analytics.giftOrdersCount}{" "}
              {locale === "ar" ? "طلب هدية" : "gifts"} ({giftSharePct}%)
            </span>
            <button
              type="button"
              onClick={onGoToOrders}
              className="inline-flex items-center gap-0.5 font-semibold text-[#0E5B63] hover:underline"
            >
              <span>{locale === "ar" ? "عرض الكل" : "Manage"}</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Inventory Valuation Card */}
        <div className="rounded-xl border border-[#E8E4DC] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#5C5A55] uppercase">
              {locale === "ar" ? "قيمة المخزون" : "Inventory Valuation"}
            </span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#B39252]/12 text-[#8A6D35]">
              <Layers className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif-luxury text-3xl font-bold text-[#1F1F1F]">
            {formatPrice(analytics.totalInventoryValue)}
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-[#E8E4DC] pt-3 text-[11px] text-[#5C5A55]">
            <span>
              {products.length} {locale === "ar" ? "منتج" : "SKUs"} •{" "}
              {analytics.totalInventoryUnits}{" "}
              {locale === "ar" ? "قطعة" : "units"}
            </span>
            <span
              className={
                analytics.lowStockProducts.length > 0
                  ? "font-semibold text-[#B42318]"
                  : "font-semibold text-[#0E5B63]"
              }
            >
              {analytics.lowStockProducts.length}{" "}
              {locale === "ar" ? "مخزون منخفض" : "low stock"}
            </span>
          </div>
        </div>

        {/* Loyalty Impact Card */}
        <div className="rounded-xl border border-[#E8E4DC] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#5C5A55] uppercase">
              {locale === "ar" ? "ولاء أوبال بريفيه" : "Opal Privé Impact"}
            </span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0E5B63]/10 text-[#0E5B63]">
              <Award className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif-luxury text-3xl font-bold text-[#1F1F1F]">
            +{analytics.totalPointsIssued.toLocaleString()}{" "}
            <span className="text-sm font-sans font-medium text-[#5C5A55]">
              {locale === "ar" ? "نقطة" : "pts"}
            </span>
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-[#E8E4DC] pt-3 text-[11px] text-[#5C5A55]">
            <span>
              {locale === "ar" ? "المستبدل" : "Redeemed"}:{" "}
              {analytics.totalPointsRedeemed.toLocaleString()}
            </span>
            <span>
              {locale === "ar" ? "الخصم" : "Saved"}:{" "}
              <strong className="text-[#08414A]">
                {formatPrice(analytics.totalDiscountGiven)}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Visual Analytics Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category Performance & Catalog Value Breakdown */}
        <div className="lg:col-span-5 rounded-xl border border-[#E8E4DC] bg-white p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#B39252]" />
                {locale === "ar"
                  ? "الأداء حسب الفئة"
                  : "Category Breakdown"}
              </h2>
              <p className="mt-0.5 text-[11px] text-[#5C5A55]">
                {analytics.totalRevenue > 0
                  ? locale === "ar"
                    ? "المبيعات مقابل قيمة المخزون المتوفر"
                    : "Sales revenue & current stock valuation per category"
                  : locale === "ar"
                    ? "توزيع قيمة المخزون والقطع حسب الفئة"
                    : "Catalog stock valuation & SKU distribution"}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {analytics.categoryRows.map((row) => {
              const primaryVal =
                analytics.totalRevenue > 0 ? row.salesRevenue : row.stockValue;
              const pct = Math.max(
                4,
                Math.round((primaryVal / analytics.maxCategoryMetric) * 100)
              );
              return (
                <div key={row.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1F1F1F]">
                      {row.label}{" "}
                      <span className="text-[11px] font-normal text-[#5C5A55]">
                        ({row.skuCount} {locale === "ar" ? "منتج" : "SKUs"} ·{" "}
                        {row.stockUnits} {locale === "ar" ? "قطعة" : "in stock"})
                      </span>
                    </span>
                    <span className="font-semibold text-[#08414A]">
                      {analytics.totalRevenue > 0
                        ? formatPrice(row.salesRevenue)
                        : formatPrice(row.stockValue)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F4F1EA]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#08414A] to-[#B39252] transition-all duration-500"
                      style={{ width: `${primaryVal === 0 ? 0 : pct}%` }}
                    />
                  </div>
                  {analytics.totalRevenue > 0 && (
                    <p className="text-[11px] text-[#5C5A55]">
                      {row.soldQty} {locale === "ar" ? "مبيعة" : "sold"} ·{" "}
                      {locale === "ar" ? "قيمة المخزون:" : "Stock value:"}{" "}
                      {formatPrice(row.stockValue)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Order Fulfillment Donut Chart + Channel Mix */}
        <div className="lg:col-span-4 rounded-xl border border-[#E8E4DC] bg-white p-6 shadow-xs space-y-5">
          <h2 className="text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#B39252]" />
            {locale === "ar" ? "توزيع حالات الطلبات" : "Order Status & Channels"}
          </h2>

          <div className="flex items-center gap-5">
            {/* CSS conic-gradient Donut paired with accessible breakdown list */}
            <div className="relative h-28 w-28 shrink-0">
              <div
                aria-hidden="true"
                className="h-full w-full rounded-full"
                style={{ background: analytics.donutGradient }}
              />
              <div className="absolute inset-3.5 flex flex-col items-center justify-center rounded-full bg-white text-center shadow-inner">
                <span className="font-serif-luxury text-xl font-bold text-[#08414A] leading-none">
                  {orders.length}
                </span>
                <span className="mt-0.5 text-[10px] text-[#5C5A55] uppercase">
                  {locale === "ar" ? "طلب" : "Orders"}
                </span>
              </div>
            </div>

            <dl className="flex-1 space-y-1.5 text-xs">
              {analytics.statusOrder.map((st) => {
                const count = analytics.statusCounts[st];
                const pct =
                  orders.length > 0 ? Math.round((count / orders.length) * 100) : 0;
                const meta = STATUS_META[st];
                return (
                  <div key={st} className="flex items-center justify-between gap-2">
                    <dt className="flex items-center gap-2 text-[#46443F]">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span>{locale === "ar" ? meta.labelAr : meta.labelEn}</span>
                    </dt>
                    <dd className="font-semibold text-[#1F1F1F] tabular-nums">
                      {count} <span className="text-[10px] text-[#5C5A55]">({pct}%)</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>

          {/* Payment & Buyer Mix Bars */}
          <div className="space-y-3 border-t border-[#E8E4DC] pt-4 text-xs">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-[#08414A]">
                  <Landmark className="h-3.5 w-3.5 text-[#0E5B63]" />
                  {locale === "ar" ? "CliQ" : "CliQ"} ({cliqSharePct}%)
                </span>
                <span className="font-medium text-[#8A6D35]">
                  {locale === "ar" ? "عند الاستلام" : "COD"} ({codSharePct}%)
                </span>
                {analytics.visaOrdersCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#5C5A55]">
                    <CreditCard className="h-3 w-3" />
                    {locale === "ar" ? "فيزا (سابق)" : "Visa (Legacy)"} ({visaSharePct}%)
                  </span>
                )}
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#E8E4DC]">
                <div
                  className="bg-[#08414A]"
                  style={{ width: `${cliqSharePct}%` }}
                />
                <div
                  className="bg-[#B39252]"
                  style={{ width: `${codSharePct}%` }}
                />
                {analytics.visaOrdersCount > 0 && (
                  <div
                    className="bg-[#64748B]"
                    style={{ width: `${visaSharePct}%` }}
                  />
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-[#1F1F1F]">
                  <Sparkles className="h-3.5 w-3.5 text-[#B39252]" />
                  {locale === "ar" ? "الأعضاء" : "Members"} ({memberSharePct}%)
                </span>
                <span className="text-[#5C5A55]">
                  {locale === "ar" ? "الزوار" : "Guests"} (
                  {analytics.validOrdersCount > 0 ? 100 - memberSharePct : 0}%)
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#E8E4DC]">
                <div
                  className="bg-[#0E5B63]"
                  style={{ width: `${memberSharePct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Low Stock Alerts & Top Performers */}
        <div className="lg:col-span-3 rounded-xl border border-[#E8E4DC] bg-white p-6 shadow-xs flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#B42318]" />
                {locale === "ar" ? "تنبيهات المخزون" : "Stock Watchlist"}
              </h2>
              <button
                type="button"
                onClick={onGoToInventory}
                className="text-[11px] font-semibold text-[#0E5B63] hover:underline"
              >
                {locale === "ar" ? "الكل" : "View All"}
              </button>
            </div>

            {analytics.lowStockProducts.length === 0 ? (
              <p className="rounded-lg bg-emerald-50/70 p-3 text-xs text-emerald-800">
                {locale === "ar"
                  ? "جميع المنتجات بمستوى مخزون آمن."
                  : "All curated pieces are well stocked (>5 units)."}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {analytics.lowStockProducts.slice(0, 4).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E8E4DC] bg-[#F7F5EF]/60 p-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={item.image_url}
                        alt=""
                        className="h-9 w-9 rounded-md object-cover shrink-0 border border-[#E8E4DC]"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1F1F1F] truncate">
                          {locale === "ar" ? item.name_ar : item.name_en}
                        </p>
                        <p className="text-[11px] text-[#B42318] font-medium">
                          {item.stock === 0
                            ? locale === "ar"
                              ? "نفذت الكمية"
                              : "Out of stock"
                            : `${item.stock} ${locale === "ar" ? "متبقي" : "left"}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onQuickRestock(item, item.stock + 5)}
                        className="rounded-md bg-[#08414A] px-2 py-1 text-[10px] font-semibold text-[#F7F5EF] hover:bg-[#0E5B63]"
                        title="Add 5 units"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditProduct(item)}
                        className="rounded-md border border-[#E8E4DC] bg-white px-2 py-1 text-[10px] font-semibold text-[#5C5A55] hover:border-[#08414A]"
                      >
                        {locale === "ar" ? "تعديل" : "Edit"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {analytics.topPerformers.length > 0 && (
            <div className="space-y-2 border-t border-[#E8E4DC] pt-4">
              <p className="text-[11px] font-semibold tracking-wider text-[#5C5A55] uppercase">
                {locale === "ar" ? "الأكثر مبيعاً" : "Top Selling"}
              </p>
              <ul className="space-y-2">
                {analytics.topPerformers.slice(0, 3).map((tp) => (
                  <li
                    key={tp.productId}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate text-[#1F1F1F]">
                      <strong className="text-[#08414A]">{tp.brand}</strong>{" "}
                      {tp.name}
                    </span>
                    <span className="shrink-0 font-semibold text-[#5C5A55]">
                      ×{tp.qty}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Recent Orders Quick Action Feed */}
      <section className="rounded-xl border border-[#E8E4DC] bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold tracking-[0.16em] text-[#08414A] uppercase flex items-center gap-2">
              <Package className="h-4 w-4 text-[#B39252]" />
              {locale === "ar" ? "أحدث الطلبات" : "Recent Orders Snapshot"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onGoToOrders}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E5B63] hover:underline"
          >
            <span>
              {locale === "ar"
                ? "إدارة جميع الطلبات"
                : "Open Full Orders Console"}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {orders.length === 0 ? (
          <p className="text-xs text-[#5C5A55] py-4">
            {locale === "ar" ? "لا توجد طلبات حتى الآن." : "No orders placed yet."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-[#E8E4DC] text-[11px] font-semibold text-[#5C5A55] uppercase">
                <tr>
                  <th className="py-2.5 pe-4 text-start">
                    {locale === "ar" ? "الطلب" : "Order"}
                  </th>
                  <th className="py-2.5 px-4 text-start">
                    {locale === "ar" ? "العميل" : "Customer"}
                  </th>
                  <th className="py-2.5 px-4 text-start">
                    {locale === "ar" ? "الدفع" : "Payment"}
                  </th>
                  <th className="py-2.5 px-4 text-start">
                    {locale === "ar" ? "الإجمالي" : "Total"}
                  </th>
                  <th className="py-2.5 ps-4 text-end">
                    {locale === "ar" ? "الحالة" : "Status"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E4DC]">
                {orders.slice(0, 5).map((order) => (
                  <tr key={order.id} className="hover:bg-[#F7F5EF]/60">
                    <td className="py-3 pe-4 font-semibold text-[#08414A]">
                      {order.order_number}
                      {order.is_gift === 1 && (
                        <span className="ms-2 inline-flex items-center gap-0.5 rounded-full bg-[#0E5B63]/10 px-2 py-0.5 text-[10px] text-[#0E5B63]">
                          <Gift className="h-2.5 w-2.5" />
                          Gift
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#1F1F1F]">
                      {order.customer_name}
                    </td>
                    <td className="py-3 px-4 text-[#5C5A55]">
                      {order.payment_method === "cliq"
                        ? locale === "ar"
                          ? "تحويل CliQ"
                          : "CliQ Transfer"
                        : order.payment_method === "visa"
                          ? locale === "ar"
                            ? `فيزا (سابق) •••• ${order.card_last4 || "4242"}`
                            : `Visa (Legacy) •••• ${order.card_last4 || "4242"}`
                          : locale === "ar"
                            ? "عند الاستلام"
                            : "COD"}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#1F1F1F]">
                      {formatPrice(order.total)}
                    </td>
                    <td className="py-3 ps-4 text-end">
                      <select
                        value={order.status}
                        aria-label={`Status for ${order.order_number}`}
                        onChange={(e) =>
                          onOrderStatus(order.id, e.target.value as OrderStatus)
                        }
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase ${STATUS_META[order.status].pill}`}
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
