"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  CreditCard,
  Eye,
  Gift,
  Landmark,
  MapPin,
  Package,
  Plus,
  Search,
  Truck,
  UserCheck,
  X,
} from "lucide-react";
import { formatPrice } from "@/lib/utils/format";
import type { Locale, Order, OrderStatus, Product } from "@/types";
import { ManualOrderModal } from "./ManualOrderModal";

interface AdminOrdersViewProps {
  orders: Order[];
  products: Product[];
  locale: Locale;
  onOrderStatus: (orderId: number, status: OrderStatus) => void;
  onOrderCreated: (order: Order) => Promise<void> | void;
}

type OrderSortCol = "id" | "customer" | "total" | "status";

const STATUS_BADGE: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  confirmed: "bg-teal-50 text-[#08414A] border-teal-200",
  shipped: "bg-blue-50 text-blue-800 border-blue-200",
  delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  cancelled: "bg-red-50 text-red-800 border-red-200",
};

export function AdminOrdersView({
  orders,
  products,
  locale,
  onOrderStatus,
  onOrderCreated,
}: AdminOrdersViewProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [typeFilter, setTypeFilter] = useState<
    "all" | "cliq" | "cod" | "visa" | "gift" | "guest"
  >("all");
  const [sortCol, setSortCol] = useState<OrderSortCol>("id");
  const [sortDir, setSortDir] = useState<"ascending" | "descending">(
    "descending"
  );
  const [inspectedOrder, setInspectedOrder] = useState<Order | null>(null);
  const [manualOrderOpen, setManualOrderOpen] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: orders.length };
    for (const o of orders) {
      counts[o.status] = (counts[o.status] || 0) + 1;
    }
    return counts;
  }, [orders]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (typeFilter === "cliq" && o.payment_method !== "cliq") return false;
      if (typeFilter === "cod" && o.payment_method !== "cod") return false;
      if (typeFilter === "visa" && o.payment_method !== "visa") return false;
      if (typeFilter === "gift" && o.is_gift !== 1) return false;
      if (typeFilter === "guest" && o.is_guest !== 1) return false;
      if (q) {
        const hit =
          o.order_number.toLowerCase().includes(q) ||
          o.customer_name.toLowerCase().includes(q) ||
          o.customer_email.toLowerCase().includes(q) ||
          (o.recipient_name ?? "").toLowerCase().includes(q) ||
          (o.items ?? []).some(
            (i) =>
              i.brand.toLowerCase().includes(q) ||
              i.product_name_en.toLowerCase().includes(q)
          );
        if (!hit) return false;
      }
      return true;
    });

    const collator = new Intl.Collator(undefined, {
      numeric: true,
      sensitivity: "base",
    });
    const factor = sortDir === "ascending" ? 1 : -1;

    return [...list].sort((a, b) => {
      if (sortCol === "id") return factor * (a.id - b.id);
      if (sortCol === "total") return factor * (a.total - b.total);
      if (sortCol === "customer")
        return factor * collator.compare(a.customer_name, b.customer_name);
      return factor * collator.compare(a.status, b.status);
    });
  }, [orders, search, statusFilter, typeFilter, sortCol, sortDir]);

  const toggleSort = (col: OrderSortCol) => {
    const nextDir =
      sortCol === col && sortDir === "ascending" ? "descending" : "ascending";
    setSortCol(col);
    setSortDir(nextDir);
    setStatusAnnouncement(
      `Sorted orders by ${col}, ${nextDir}, ${filteredAndSorted.length} rows`
    );
  };

  const openInspector = (order: Order) => {
    setInspectedOrder(order);
    dialogRef.current?.showModal();
  };

  const closeInspector = () => {
    dialogRef.current?.close();
    setInspectedOrder(null);
  };

  const activeOrder = inspectedOrder
    ? orders.find((o) => o.id === inspectedOrder.id) || inspectedOrder
    : null;

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="rounded-xl border border-[#E8E4DC] bg-white p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: locale === "ar" ? "الكل" : "All" },
                { id: "pending", label: locale === "ar" ? "قيد الانتظار" : "Pending" },
                { id: "confirmed", label: locale === "ar" ? "مؤكد" : "Confirmed" },
                { id: "shipped", label: locale === "ar" ? "تم الشحن" : "Shipped" },
                { id: "delivered", label: locale === "ar" ? "تم التوصيل" : "Delivered" },
                { id: "cancelled", label: locale === "ar" ? "ملغي" : "Cancelled" },
              ] as const
            ).map((pill) => {
              const active = statusFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#08414A] bg-[#08414A] text-[#F7F5EF]"
                      : "border-[#E8E4DC] bg-[#F7F5EF]/60 text-[#5C5A55] hover:border-[#B39252]"
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      active ? "bg-white/20 text-[#D4AF37]" : "bg-white text-[#1F1F1F]"
                    }`}
                  >
                    {statusCounts[pill.id] || 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Type Filter */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 inset-s-3 h-3.5 w-3.5 text-[#5C5A55]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  locale === "ar"
                    ? "بحث برقم الطلب أو العميل..."
                    : "Search order #, customer, item..."
                }
                className="w-56 rounded-lg border border-[#E8E4DC] bg-[#F7F5EF]/50 ps-8 pe-3 py-2 text-xs focus:border-[#08414A]"
              />
            </div>

            <select
              aria-label="Filter order type"
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(
                  e.target.value as
                    | "all"
                    | "cliq"
                    | "cod"
                    | "visa"
                    | "gift"
                    | "guest"
                )
              }
              className="rounded-lg border border-[#E8E4DC] bg-white px-3 py-2 text-xs font-medium text-[#1F1F1F]"
            >
              <option value="all">
                {locale === "ar" ? "جميع القنوات" : "All Channels"}
              </option>
              <option value="cliq">
                {locale === "ar" ? "تحويل CliQ" : "CliQ Transfer"}
              </option>
              <option value="cod">
                {locale === "ar" ? "الدفع عند الاستلام (COD)" : "Cash on Delivery"}
              </option>
              <option value="visa">
                {locale === "ar" ? "بطاقة فيزا (سابق)" : "Visa Card (Legacy)"}
              </option>
              <option value="gift">
                {locale === "ar" ? "طلبات الهدايا فقط" : "Gift Orders Only"}
              </option>
              <option value="guest">
                {locale === "ar" ? "الزوار فقط" : "Guest Checkout"}
              </option>
            </select>

            <button
              type="button"
              onClick={() => setManualOrderOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B39252] px-4 py-2 text-xs font-semibold tracking-[0.12em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40] transition-colors shadow-xs"
            >
              <Plus className="h-4 w-4" />
              <span>
                {locale === "ar" ? "إنشاء طلب يدوي" : "Create Manual Order"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Screen reader live sort status */}
      <div role="status" className="visually-hidden">
        {statusAnnouncement}
      </div>

      {/* Modern Orders Table */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="orders-table-caption"
        className="overflow-x-auto rounded-xl border border-[#E8E4DC] bg-white shadow-xs"
      >
        <table className="min-w-[820px] w-full text-start text-xs">
          <caption id="orders-table-caption" className="visually-hidden">
            Opal Orders and Fulfillment Table
          </caption>
          <thead className="border-b border-[#E8E4DC] bg-[#F7F5EF] text-[11px] font-semibold tracking-wider text-[#5C5A55] uppercase">
            <tr>
              <th
                scope="col"
                aria-sort={sortCol === "id" ? sortDir : undefined}
                className="text-start"
              >
                <button
                  type="button"
                  onClick={() => toggleSort("id")}
                  className="inline-flex w-full items-center gap-1.5 p-4 text-start hover:text-[#08414A]"
                >
                  <span>{locale === "ar" ? "الطلب والتاريخ" : "Order"}</span>
                  <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                </button>
              </th>
              <th
                scope="col"
                aria-sort={sortCol === "customer" ? sortDir : undefined}
                className="text-start"
              >
                <button
                  type="button"
                  onClick={() => toggleSort("customer")}
                  className="inline-flex w-full items-center gap-1.5 p-4 text-start hover:text-[#08414A]"
                >
                  <span>{locale === "ar" ? "المشتري" : "Customer"}</span>
                  <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" className="p-4 text-start">
                {locale === "ar" ? "القطع" : "Items"}
              </th>
              <th scope="col" className="p-4 text-start">
                {locale === "ar" ? "الدفع والإهداء" : "Payment & Type"}
              </th>
              <th
                scope="col"
                aria-sort={sortCol === "total" ? sortDir : undefined}
                className="text-start"
              >
                <button
                  type="button"
                  onClick={() => toggleSort("total")}
                  className="inline-flex w-full items-center gap-1.5 p-4 text-start hover:text-[#08414A]"
                >
                  <span>{locale === "ar" ? "الإجمالي" : "Total"}</span>
                  <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                </button>
              </th>
              <th
                scope="col"
                aria-sort={sortCol === "status" ? sortDir : undefined}
                className="text-start"
              >
                <button
                  type="button"
                  onClick={() => toggleSort("status")}
                  className="inline-flex w-full items-center gap-1.5 p-4 text-start hover:text-[#08414A]"
                >
                  <span>{locale === "ar" ? "الحالة" : "Status"}</span>
                  <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" className="p-4 text-end">
                {locale === "ar" ? "التفاصيل" : "Inspect"}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E8E4DC]">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-sm text-[#5C5A55]">
                  {locale === "ar"
                    ? "لا توجد طلبات مطابقة للبحث الحالي."
                    : "No orders match the current filters."}
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((order) => {
                const items = order.items ?? [];
                const totalQty = items.reduce((s, i) => s + i.quantity, 0);
                return (
                  <tr
                    key={order.id}
                    className="hover:bg-[#F7F5EF]/60 transition-colors"
                  >
                    <td className="p-4">
                      <p className="font-semibold text-[#08414A]">
                        {order.order_number}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#5C5A55]">
                        {order.created_at?.slice(0, 16).replace("T", " ")}
                      </p>
                    </td>

                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#1F1F1F]">
                          {order.customer_name}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            order.is_guest
                              ? "bg-[#E8E4DC] text-[#5C5A55]"
                              : "bg-[#0E5B63]/10 text-[#08414A]"
                          }`}
                        >
                          {order.is_guest ? "Guest" : "Member"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#5C5A55]">
                        {order.shipping_city}, {order.shipping_country}
                      </p>
                    </td>

                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2 rtl:space-x-reverse">
                          {items.slice(0, 3).map((it) => (
                            <img
                              key={it.id}
                              src={it.image_url}
                              alt=""
                              className="h-8 w-8 rounded-full border-2 border-white object-cover bg-[#F4F1EA]"
                            />
                          ))}
                        </div>
                        <span className="font-medium text-[#46443F]">
                          {totalQty} {totalQty === 1 ? "piece" : "pieces"}
                        </span>
                      </div>
                    </td>

                    <td className="p-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#E8E4DC] bg-[#F7F5EF] px-2 py-0.5 font-medium text-[#1F1F1F]">
                          {order.payment_method === "cliq" ? (
                            <>
                              <Landmark className="h-3 w-3 text-[#0E5B63]" />
                              {locale === "ar" ? "تحويل CliQ" : "CliQ"}
                            </>
                          ) : order.payment_method === "visa" ? (
                            <>
                              <CreditCard className="h-3 w-3 text-[#08414A]" />
                              {locale === "ar"
                                ? "فيزا (سابق)"
                                : `${order.payment_provider?.toUpperCase() || "VISA"}`}
                              {order.card_last4 ? ` ••${order.card_last4}` : ""}
                            </>
                          ) : (
                            <>
                              <Truck className="h-3 w-3 text-[#B39252]" />
                              {locale === "ar" ? "عند الاستلام" : "COD"}
                            </>
                          )}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            order.payment_status === "paid"
                              ? "bg-emerald-50 text-emerald-800"
                              : order.payment_status === "awaiting_payment"
                                ? "bg-amber-50 text-amber-800"
                                : order.payment_status === "refunded"
                                  ? "bg-slate-100 text-slate-700"
                                  : order.payment_status === "failed" ||
                                      order.payment_status === "cancelled"
                                    ? "bg-red-50 text-[#B42318]"
                                    : "bg-[#F4F1EA] text-[#5C5A55]"
                          }`}
                        >
                          {order.payment_status === "paid"
                            ? locale === "ar"
                              ? "مدفوع"
                              : "Paid"
                            : order.payment_status === "awaiting_payment"
                              ? locale === "ar"
                                ? "بانتظار الدفع"
                                : "Awaiting Payment"
                              : order.payment_status === "refunded"
                                ? locale === "ar"
                                  ? "مسترد"
                                  : "Refunded"
                                : order.payment_status === "failed"
                                  ? locale === "ar"
                                    ? "فشل"
                                    : "Failed"
                                  : order.payment_status === "cancelled"
                                    ? locale === "ar"
                                      ? "ملغي"
                                      : "Cancelled"
                                    : locale === "ar"
                                      ? "دفع عند الاستلام"
                                      : "COD Pending"}
                        </span>
                        {order.is_gift === 1 && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#08414A] px-2 py-0.5 text-[10px] font-semibold text-[#D4AF37]">
                            <Gift className="h-3 w-3" />
                            Gift
                          </span>
                        )}
                      </div>
                      {order.payment_reference && (
                        <p className="mt-1 text-[10px] text-[#5C5A55] truncate max-w-[190px]">
                          Ref: {order.payment_reference}
                        </p>
                      )}
                    </td>

                    <td className="p-4">
                      <p className="font-bold text-[#1F1F1F] text-sm">
                        {formatPrice(order.total)}
                      </p>
                      {order.points_redeemed > 0 && (
                        <p className="text-[10px] text-[#0E5B63]">
                          -{order.points_redeemed} pts (-
                          {formatPrice(order.discount_amount)})
                        </p>
                      )}
                    </td>

                    <td className="p-4">
                      <select
                        value={order.status}
                        aria-label={`Status for ${order.order_number}`}
                        onChange={(e) =>
                          onOrderStatus(order.id, e.target.value as OrderStatus)
                        }
                        className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase ${STATUS_BADGE[order.status]}`}
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>

                    <td className="p-4 text-end">
                      <button
                        type="button"
                        onClick={() => openInspector(order)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#08414A]/30 bg-white px-3 py-1.5 font-semibold text-[#08414A] hover:bg-[#08414A] hover:text-[#F7F5EF] transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{locale === "ar" ? "عرض" : "Inspect"}</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Native Order Inspector Dialog */}
      <dialog
        ref={dialogRef}
        aria-labelledby="order-inspector-title"
        closedby="any"
        onClose={() => setInspectedOrder(null)}
        onClick={(e) => {
          if (e.target === dialogRef.current) closeInspector();
        }}
        className="w-full max-w-2xl bg-[#F7F5EF] p-0"
      >
        {activeOrder && (
          <>
            <div className="flex items-center justify-between border-b border-[#D4AF37]/30 bg-[#08414A] px-6 py-4 text-[#F7F5EF]">
              <div>
                <h1
                  id="order-inspector-title"
                  className="font-serif-luxury text-lg font-semibold tracking-[0.14em] uppercase"
                >
                  {activeOrder.order_number}
                </h1>
                <p className="text-[11px] text-[#E8E4DC]/80">
                  {activeOrder.created_at}
                </p>
              </div>
              <button
                type="button"
                onClick={closeInspector}
                className="p-1 text-[#F7F5EF] hover:bg-[#0E5B63]"
                aria-label="Close order details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-5 text-xs">
              {/* Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E8E4DC] bg-white p-4">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-[#0E5B63]" />
                  <span className="font-semibold text-[#1F1F1F]">
                    {activeOrder.customer_name}
                  </span>
                  <span className="rounded-full bg-[#E8E4DC] px-2 py-0.5 text-[10px] font-semibold">
                    {activeOrder.is_guest ? "Guest" : "Member"}
                  </span>
                </div>

                <select
                  value={activeOrder.status}
                  aria-label="Update order status"
                  onChange={(e) =>
                    onOrderStatus(activeOrder.id, e.target.value as OrderStatus)
                  }
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold uppercase ${STATUS_BADGE[activeOrder.status]}`}
                >
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              {/* Buyer & Delivery / Gift Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-lg border border-[#E8E4DC] bg-white p-4 space-y-1.5">
                  <p className="font-semibold uppercase tracking-wider text-[#08414A] flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#B39252]" />
                    Buyer & Billing Shipping
                  </p>
                  <p className="text-[#1F1F1F] font-medium">
                    {activeOrder.customer_email}
                  </p>
                  <p className="text-[#5C5A55]">{activeOrder.customer_phone}</p>
                  <p className="text-[#5C5A55]">
                    {activeOrder.shipping_address}, {activeOrder.shipping_city},{" "}
                    {activeOrder.shipping_country}
                  </p>
                </div>

                {activeOrder.is_gift === 1 && (
                  <div className="rounded-lg border border-[#0E5B63]/30 bg-[#0E5B63]/5 p-4 space-y-1.5">
                    <p className="font-semibold uppercase tracking-wider text-[#08414A] flex items-center gap-1.5">
                      <Gift className="h-3.5 w-3.5 text-[#B39252]" />
                      {locale === "ar"
                        ? "بيانات مستلم الهدية (COD مقفل)"
                        : "Gift Recipient (COD Locked)"}
                    </p>
                    <p className="font-semibold text-[#1F1F1F]">
                      {activeOrder.recipient_name}
                    </p>
                    <p className="text-[#5C5A55]">{activeOrder.recipient_phone}</p>
                    <p className="text-[#5C5A55]">
                      {activeOrder.recipient_address}, {activeOrder.recipient_city},{" "}
                      {activeOrder.recipient_country}
                    </p>
                    {activeOrder.gift_message && (
                      <p className="mt-1 italic text-[#08414A]">
                        &ldquo;{activeOrder.gift_message}&rdquo;
                      </p>
                    )}
                  </div>
                )}

                <div
                  className={`rounded-lg border border-[#E8E4DC] bg-white p-4 space-y-1.5 ${
                    activeOrder.is_gift === 1 ? "sm:col-span-2" : ""
                  }`}
                >
                  <p className="font-semibold uppercase tracking-wider text-[#08414A] flex items-center gap-1.5">
                    {activeOrder.payment_method === "cliq" ? (
                      <Landmark className="h-3.5 w-3.5 text-[#0E5B63]" />
                    ) : (
                      <CreditCard className="h-3.5 w-3.5 text-[#B39252]" />
                    )}
                    {locale === "ar" ? "الدفع والولاء" : "Payment & Loyalty"}
                  </p>
                  <p className="text-[#1F1F1F] font-medium">
                    {activeOrder.payment_method === "cliq"
                      ? `${locale === "ar" ? "تحويل CliQ" : "CliQ Transfer"} (${activeOrder.payment_status})`
                      : activeOrder.payment_method === "visa"
                        ? `${activeOrder.payment_provider?.toUpperCase() || "VISA"}${activeOrder.card_last4 ? ` •••• ${activeOrder.card_last4}` : ""} (${activeOrder.payment_status})`
                        : `${locale === "ar" ? "الدفع عند الاستلام" : "Cash on Delivery"} (${activeOrder.payment_status})`}
                  </p>
                  {activeOrder.payment_reference && (
                    <p className="text-[#5C5A55]">
                      {activeOrder.payment_method === "cliq"
                        ? locale === "ar"
                          ? `مرجع CliQ: ${activeOrder.payment_reference}`
                          : `CliQ Ref: ${activeOrder.payment_reference}`
                        : `Gateway Ref: ${activeOrder.payment_reference}`}
                    </p>
                  )}
                  <p className="text-[#5C5A55]">
                    {locale === "ar" ? "النقاط المكتسبة" : "Points Earned"}: +
                    {activeOrder.points_earned} pts
                  </p>
                  <p className="text-[#5C5A55]">
                    {locale === "ar" ? "النقاط المستبدلة" : "Points Redeemed"}:{" "}
                    {activeOrder.points_redeemed} pts
                  </p>
                </div>
              </div>

              {/* Line Items */}
              <div className="rounded-lg border border-[#E8E4DC] bg-white overflow-hidden">
                <div className="border-b border-[#E8E4DC] bg-[#F7F5EF] px-4 py-2.5 font-semibold uppercase tracking-wider text-[#08414A] flex items-center gap-1.5">
                  <Package className="h-3.5 w-3.5 text-[#B39252]" />
                  Order Line Items
                </div>
                <ul className="divide-y divide-[#E8E4DC]">
                  {(activeOrder.items ?? []).map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={item.image_url}
                          alt={item.product_name_en}
                          className="h-11 w-11 rounded-md border border-[#E8E4DC] object-cover"
                        />
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#B39252]">
                            {item.brand}
                          </p>
                          <p className="font-semibold text-[#1F1F1F]">
                            {locale === "ar"
                              ? item.product_name_ar
                              : item.product_name_en}
                          </p>
                          <p className="text-[11px] text-[#5C5A55]">
                            {formatPrice(item.unit_price)} × {item.quantity}
                          </p>
                          {item.selected_options && (
                            <p className="text-[10px] text-[#0E5B63] font-medium">
                              {Object.values(item.selected_options).join(" / ")}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="font-bold text-[#1F1F1F]">
                        {formatPrice(item.unit_price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-[#E8E4DC] bg-[#F7F5EF]/60 px-4 py-3 space-y-1">
                  <div className="flex justify-between text-[#5C5A55]">
                    <span>Subtotal</span>
                    <span>{formatPrice(activeOrder.subtotal)}</span>
                  </div>
                  {activeOrder.discount_amount > 0 && (
                    <div className="flex justify-between text-[#0E5B63]">
                      <span>Loyalty Discount</span>
                      <span>-{formatPrice(activeOrder.discount_amount)}</span>
                    </div>
                  )}
                  {activeOrder.shipping_fee > 0 && (
                    <div className="flex justify-between text-[#5C5A55]">
                      <span>{locale === "ar" ? "رسوم التوصيل" : "Shipping Fee"}</span>
                      <span>{formatPrice(activeOrder.shipping_fee)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-sm text-[#08414A] pt-1 border-t border-[#E8E4DC]">
                    <span>Total</span>
                    <span>{formatPrice(activeOrder.total)}</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </dialog>

      <ManualOrderModal
        open={manualOrderOpen}
        onClose={() => setManualOrderOpen(false)}
        products={products}
        locale={locale}
        onCreated={onOrderCreated}
      />
    </div>
  );
}
