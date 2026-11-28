"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  DollarSign,
  Edit3,
  Gift,
  Globe,
  LogOut,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { formatPrice } from "@/lib/utils/format";
import type { Category, Order, OrderStatus, Product, ProductBadge } from "@/types";
import { useOpal } from "@/context/OpalContext";
import { OpalLogo } from "@/components/common/OpalLogo";

interface AdminClientProps {
  initialProducts: Product[];
  initialOrders: Order[];
}

const PRESET_IMAGES = [
  "/images/watch-datejust.jpg",
  "/images/watch-seamaster.jpg",
  "/images/perfume-oud.jpg",
  "/images/perfume-interlude.jpg",
  "/images/perfume-opal.jpg",
  "/images/wallet-leather.jpg",
  "/images/wallet-cardholder.jpg",
  "/images/gift-packaging.jpg",
];

const EMPTY_FORM = {
  brand: "",
  name_en: "",
  name_ar: "",
  description_en: "",
  description_ar: "",
  category: "watches" as Category,
  price: "350",
  stock: "10",
  badge: "" as string,
  image_url: "/images/watch-datejust.jpg",
  featured: true,
};

export function AdminClient({
  initialProducts,
  initialOrders,
}: AdminClientProps) {
  const { locale, toggleLocale, t, user, refreshSession, logout, showToast } =
    useOpal();

  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [activeTab, setActiveTab] = useState<"inventory" | "orders">("inventory");
  const [search, setSearch] = useState("");

  // Admin Login Form (when not signed in as admin)
  const [loginEmail, setLoginEmail] = useState("admin@opal.luxury");
  const [loginPassword, setLoginPassword] = useState("OpalAdmin2026!");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Add / Edit Product Dialog
  const productDialogRef = useRef<HTMLDialogElement>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    const [pRes, oRes] = await Promise.all([
      fetch("/api/products", { cache: "no-store" }),
      fetch("/api/orders", { cache: "no-store" }),
    ]);
    if (pRes.ok) {
      const pData = await pRes.json();
      setProducts(pData.products ?? []);
    }
    if (oRes.ok) {
      const oData = await oRes.json();
      setOrders(oData.orders ?? []);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "admin") {
      loadAdminData();
    }
  }, [user, loadAdminData]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Sign in failed.");
      } else if (data.user?.role !== "admin") {
        setLoginError("This account does not have administrator privileges.");
      } else {
        await refreshSession();
        await loadAdminData();
      }
    } catch {
      setLoginError("Network error.");
    } finally {
      setLoginBusy(false);
    }
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    productDialogRef.current?.showModal();
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setForm({
      brand: p.brand,
      name_en: p.name_en,
      name_ar: p.name_ar,
      description_en: p.description_en,
      description_ar: p.description_ar,
      category: p.category,
      price: String(p.price),
      stock: String(p.stock),
      badge: p.badge || "",
      image_url: p.image_url,
      featured: p.featured === 1,
    });
    setFormError(null);
    productDialogRef.current?.showModal();
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Upload failed.");
      } else {
        setForm((prev) => ({ ...prev, image_url: data.url }));
        showToast(locale === "ar" ? "تم رفع الصورة بنجاح" : "Image uploaded!");
      }
    } catch {
      setFormError("Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);

    const payload = {
      brand: form.brand,
      name_en: form.name_en,
      name_ar: form.name_ar || form.name_en,
      description_en: form.description_en,
      description_ar: form.description_ar || form.description_en,
      category: form.category,
      price: Number(form.price),
      stock: Number.parseInt(form.stock, 10),
      badge: (form.badge || null) as ProductBadge,
      image_url: form.image_url,
      featured: form.featured,
    };

    try {
      const res = await fetch(
        editingProduct ? `/api/products/${editingProduct.id}` : "/api/products",
        {
          method: editingProduct ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to save product.");
        return;
      }

      productDialogRef.current?.close();
      await loadAdminData();
      showToast(
        editingProduct
          ? locale === "ar"
            ? "تم تحديث المنتج بنجاح"
            : "Product updated"
          : locale === "ar"
            ? "تمت إضافة المنتج الجديد"
            : "New piece published"
      );
    } catch {
      setFormError("Network error saving product.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (
    product: Product,
    patch: Partial<{ price: number; stock: number }>
  ) => {
    const res = await fetch(`/api/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? data.product : p))
      );
      showToast(locale === "ar" ? "تم الحفظ" : "Saved");
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(t.admin.confirmDelete)) return;
    const res = await fetch(`/api/products/${product.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      showToast(locale === "ar" ? "تم حذف المنتج" : "Product deleted");
    }
  };

  const handleOrderStatus = async (orderId: number, status: OrderStatus) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status } : o))
      );
      showToast(locale === "ar" ? "تم تحديث حالة الطلب" : "Order status updated");
    }
  };

  const totalRevenue = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.total, 0);
  const lowStockCount = products.filter((p) => p.stock <= 5).length;
  const giftOrdersCount = orders.filter((o) => o.is_gift === 1).length;
  const pointsIssued = orders.reduce((sum, o) => sum + o.points_earned, 0);

  const visibleProducts = products.filter((p) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      p.brand.toLowerCase().includes(q) ||
      p.name_en.toLowerCase().includes(q) ||
      p.name_ar.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center ivory-marble-bg px-4 py-12">
        <div className="w-full max-w-md border border-[#D4AF37]/40 bg-white shadow-xl">
          <div className="opal-marble-bg px-6 py-6 text-center text-[#F7F5EF]">
            <OpalLogo variant="light" showCrest />
            <h1 className="mt-4 font-serif-luxury text-xl font-semibold tracking-[0.16em] uppercase">
              {t.admin.accessDenied}
            </h1>
            <p className="mt-1 text-xs text-[#E8E4DC]/80">{t.admin.accessDesc}</p>
          </div>

          <form onSubmit={handleAdminLogin} className="p-6 space-y-4">
            <div>
              <label htmlFor="adm-email" className="block text-xs font-semibold uppercase mb-1">
                {t.auth.emailLabel}
              </label>
              <input
                id="adm-email"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="adm-pwd" className="block text-xs font-semibold uppercase mb-1">
                {t.auth.passwordLabel}
              </label>
              <input
                id="adm-pwd"
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>

            {loginError && (
              <p role="alert" className="rounded-sm bg-[#FEF3F2] px-3 py-2 text-xs text-[#B42318]">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full bg-[#08414A] py-3 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63]"
            >
              {loginBusy ? "..." : t.auth.signInBtn}
            </button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-[#0E5B63] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t.admin.backToStore}
              </Link>
              <button
                type="button"
                onClick={toggleLocale}
                className="inline-flex items-center gap-1 text-[#5C5A55] hover:text-[#1F1F1F]"
              >
                <Globe className="h-3.5 w-3.5" />
                {locale === "en" ? "عربي" : "EN"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh ivory-marble-bg flex flex-col">
      {/* Admin Top Header */}
      <header className="bg-[#08414A] text-[#F7F5EF] border-b border-[#D4AF37]/40">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-4">
            <OpalLogo variant="light" compact />
            <div className="border-s border-[#D4AF37]/30 ps-4">
              <h1 className="font-serif-luxury text-lg sm:text-xl font-semibold tracking-[0.14em] uppercase flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#D4AF37]" />
                {t.admin.title}
              </h1>
              <p className="text-xs text-[#E8E4DC]/80">{t.admin.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#D4AF37]/40 px-3 py-1.5 hover:bg-[#0E5B63]"
            >
              <Globe className="h-3.5 w-3.5 text-[#D4AF37]" />
              {locale === "en" ? "عربي" : "EN"}
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#F7F5EF]/30 px-3 py-1.5 hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.admin.backToStore}
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#B39252] px-3 py-1.5 font-semibold text-[#F7F5EF] hover:bg-[#9F7E40]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t.auth.signOut}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 space-y-8">
        {/* KPI Cards */}
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            {
              label: t.admin.kpis.revenue,
              value: formatPrice(totalRevenue),
              icon: DollarSign,
            },
            {
              label: t.admin.kpis.orders,
              value: String(orders.length),
              icon: ShoppingBag,
            },
            {
              label: t.admin.kpis.products,
              value: String(products.length),
              icon: Package,
            },
            {
              label: t.admin.kpis.lowStock,
              value: String(lowStockCount),
              icon: AlertTriangle,
            },
            {
              label: t.admin.kpis.gifts,
              value: String(giftOrdersCount),
              icon: Gift,
            },
            {
              label: t.admin.kpis.points,
              value: pointsIssued.toLocaleString(),
              icon: Award,
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="border border-[#E8E4DC] bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between text-[#5C5A55]">
                <span className="text-[11px] font-semibold tracking-wider uppercase">
                  {kpi.label}
                </span>
                <kpi.icon className="h-4 w-4 text-[#B39252]" />
              </div>
              <p className="mt-2 font-serif-luxury text-2xl font-bold text-[#08414A]">
                {kpi.value}
              </p>
            </div>
          ))}
        </section>

        {/* Tab Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D4AF37]/30 pb-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab("inventory")}
              className={`pb-2 text-xs font-semibold tracking-[0.16em] uppercase border-b-2 transition-colors ${
                activeTab === "inventory"
                  ? "border-[#B39252] text-[#08414A]"
                  : "border-transparent text-[#5C5A55]"
              }`}
            >
              {t.admin.tabs.inventory} ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("orders")}
              className={`pb-2 text-xs font-semibold tracking-[0.16em] uppercase border-b-2 transition-colors ${
                activeTab === "orders"
                  ? "border-[#B39252] text-[#08414A]"
                  : "border-transparent text-[#5C5A55]"
              }`}
            >
              {t.admin.tabs.orders} ({orders.length})
            </button>
          </div>

          {activeTab === "inventory" && (
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.header.searchPlaceholder}
                className="rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 bg-[#B39252] px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40]"
              >
                <Plus className="h-4 w-4" />
                {t.admin.addProduct}
              </button>
            </div>
          )}
        </div>

        {/* Inventory Table */}
        {activeTab === "inventory" ? (
          <div className="overflow-x-auto border border-[#E8E4DC] bg-white shadow-xs">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-[#E8E4DC] bg-[#F7F5EF] text-[11px] font-semibold tracking-wider text-[#5C5A55] uppercase">
                <tr>
                  <th className="p-4 text-start">Piece</th>
                  <th className="p-4 text-start">{t.admin.fields.category}</th>
                  <th className="p-4 text-start">{t.admin.fields.price}</th>
                  <th className="p-4 text-start">{t.admin.fields.stock}</th>
                  <th className="p-4 text-start">{t.admin.fields.badge}</th>
                  <th className="p-4 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E4DC]">
                {visibleProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F7F5EF]/60">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.image_url}
                          alt={p.name_en}
                          className="h-14 w-14 rounded-sm border border-[#E8E4DC] bg-[#F4F1EA] object-cover shrink-0"
                        />
                        <div>
                          <p className="text-[10px] font-semibold tracking-widest text-[#B39252] uppercase">
                            {p.brand}
                          </p>
                          <p className="font-serif-luxury text-sm font-semibold text-[#1F1F1F]">
                            {locale === "ar" ? p.name_ar : p.name_en}
                          </p>
                          <p className="text-[11px] text-[#5C5A55]">
                            {locale === "ar" ? p.name_en : p.name_ar}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 uppercase font-medium text-[#5C5A55]">
                      {p.category}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#5C5A55]">$</span>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          defaultValue={p.price}
                          aria-label={`Price for ${p.name_en}`}
                          onBlur={(e) => {
                            const nextPrice = Number(e.target.value);
                            if (Number.isFinite(nextPrice) && nextPrice !== p.price) {
                              handleQuickPatch(p, { price: nextPrice });
                            }
                          }}
                          className="w-24 rounded-sm border border-[#E8E4DC] bg-white px-2 py-1 font-semibold"
                        />
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickPatch(p, { stock: Math.max(0, p.stock - 1) })
                          }
                          className="h-7 w-7 rounded-sm border border-[#E8E4DC] hover:bg-[#E8E4DC]"
                          aria-label="Decrease stock"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={p.stock}
                          aria-label={`Stock for ${p.name_en}`}
                          onChange={(e) => {
                            const val = Number.parseInt(e.target.value || "0", 10);
                            if (Number.isInteger(val) && val >= 0) {
                              handleQuickPatch(p, { stock: val });
                            }
                          }}
                          className={`w-16 rounded-sm border px-2 py-1 text-center font-semibold ${
                            p.stock <= 5
                              ? "border-[#B39252] bg-[#FEF3F2] text-[#B42318]"
                              : "border-[#E8E4DC] bg-white"
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickPatch(p, { stock: p.stock + 1 })}
                          className="h-7 w-7 rounded-sm border border-[#E8E4DC] hover:bg-[#E8E4DC]"
                          aria-label="Increase stock"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="p-4">
                      {p.badge ? (
                        <span className="bg-[#08414A] px-2 py-0.5 text-[10px] font-semibold text-[#F7F5EF] uppercase">
                          {p.badge}
                        </span>
                      ) : (
                        <span className="text-[#5C5A55]">—</span>
                      )}
                    </td>
                    <td className="p-4 text-end">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="inline-flex items-center gap-1 rounded-sm border border-[#08414A]/30 px-2.5 py-1.5 font-medium text-[#08414A] hover:bg-[#08414A] hover:text-[#F7F5EF]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="inline-flex items-center gap-1 rounded-sm border border-[#B42318]/30 px-2.5 py-1.5 font-medium text-[#B42318] hover:bg-[#B42318] hover:text-white"
                          aria-label={`${t.admin.deleteProduct} ${p.name_en}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          /* Orders Tab */
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="border border-[#E8E4DC] bg-white p-10 text-center text-sm text-[#5C5A55]">
                No orders placed yet.
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="border border-[#E8E4DC] bg-white p-5 space-y-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E4DC] pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[#08414A]">
                          {order.order_number}
                        </span>
                        <span className="rounded-full bg-[#E8E4DC] px-2.5 py-0.5 text-[10px] font-semibold uppercase">
                          {order.is_guest ? "Guest" : "Member"}
                        </span>
                        {order.is_gift === 1 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#0E5B63] px-2.5 py-0.5 text-[10px] font-semibold text-[#D4AF37]">
                            <Gift className="h-3 w-3" />
                            Gift Delivery (COD Locked)
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#5C5A55]">
                        Buyer: <strong>{order.customer_name}</strong> ({order.customer_email} •{" "}
                        {order.customer_phone})
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-base font-bold text-[#1F1F1F]">
                        {formatPrice(order.total)}
                      </span>
                      <select
                        value={order.status}
                        aria-label={`Status for ${order.order_number}`}
                        onChange={(e) =>
                          handleOrderStatus(order.id, e.target.value as OrderStatus)
                        }
                        className="rounded-sm border border-[#D4AF37]/50 bg-[#F7F5EF] px-3 py-1.5 text-xs font-semibold uppercase"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1">
                      <p className="font-semibold uppercase tracking-wider text-[#08414A]">
                        Payment & Loyalty
                      </p>
                      <p className="text-[#5C5A55]">
                        Method:{" "}
                        <strong>
                          {order.payment_method === "visa"
                            ? `Visa •••• ${order.card_last4 || "4242"}`
                            : "Cash on Delivery"}
                        </strong>
                      </p>
                      <p className="text-[#5C5A55]">
                        Points Redeemed: {order.points_redeemed} (-
                        {formatPrice(order.discount_amount)}) • Points Earned: +
                        {order.points_earned}
                      </p>
                    </div>

                    {order.is_gift === 1 ? (
                      <div className="rounded-sm border border-[#0E5B63]/25 bg-[#0E5B63]/5 p-3 space-y-1">
                        <p className="font-semibold text-[#08414A] flex items-center gap-1.5">
                          <Gift className="h-3.5 w-3.5 text-[#B39252]" />
                          Deliver Gift To: {order.recipient_name}
                        </p>
                        <p className="text-[#5C5A55]">
                          {order.recipient_phone} • {order.recipient_address},{" "}
                          {order.recipient_city}, {order.recipient_country}
                        </p>
                        {order.gift_message && (
                          <p className="italic text-[#08414A]">
                            &ldquo;{order.gift_message}&rdquo;
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <p className="font-semibold uppercase tracking-wider text-[#08414A]">
                          Shipping Address
                        </p>
                        <p className="text-[#5C5A55]">
                          {order.shipping_address}, {order.shipping_city},{" "}
                          {order.shipping_country}
                        </p>
                      </div>
                    )}
                  </div>

                  {order.items && order.items.length > 0 && (
                    <div className="flex flex-wrap gap-3 pt-1">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-2 rounded-sm border border-[#E8E4DC] bg-[#F7F5EF] px-3 py-1.5 text-xs"
                        >
                          <img
                            src={item.image_url}
                            alt={item.product_name_en}
                            className="h-8 w-8 rounded-sm object-cover"
                          />
                          <span>
                            <strong>{item.brand}</strong> {item.product_name_en} ×{" "}
                            {item.quantity}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* Add / Edit Product Native Dialog */}
      <dialog
        ref={productDialogRef}
        aria-labelledby="admin-product-modal-title"
        closedby="any"
        onClick={(e) => {
          if (e.target === productDialogRef.current) productDialogRef.current?.close();
        }}
        className="w-full max-w-2xl bg-[#F7F5EF] p-0"
      >
        <div className="flex items-center justify-between border-b border-[#D4AF37]/30 bg-[#08414A] px-6 py-4 text-[#F7F5EF]">
          <h1
            id="admin-product-modal-title"
            className="font-serif-luxury text-lg font-semibold tracking-[0.14em] uppercase"
          >
            {editingProduct ? t.admin.editProduct : t.admin.addProduct}
          </h1>
          <button
            type="button"
            onClick={() => productDialogRef.current?.close()}
            className="p-1 text-[#F7F5EF] hover:bg-[#0E5B63]"
            aria-label={t.checkout.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSaveProduct} className="overflow-y-auto p-6 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="p-brand" className="block font-semibold uppercase mb-1">
                {t.admin.fields.brand} *
              </label>
              <input
                id="p-brand"
                type="text"
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="ROLEX / TOM FORD / OPAL"
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="p-cat" className="block font-semibold uppercase mb-1">
                {t.admin.fields.category} *
              </label>
              <select
                id="p-cat"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as Category })
                }
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
              >
                <option value="watches">Watches</option>
                <option value="perfumes">Perfumes</option>
                <option value="wallets">Wallets</option>
                <option value="gifts">Gifts</option>
              </select>
            </div>

            <div>
              <label htmlFor="p-name-en" className="block font-semibold uppercase mb-1">
                {t.admin.fields.nameEn} *
              </label>
              <input
                id="p-name-en"
                type="text"
                required
                value={form.name_en}
                onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="p-name-ar" className="block font-semibold uppercase mb-1">
                {t.admin.fields.nameAr}
              </label>
              <input
                id="p-name-ar"
                type="text"
                dir="rtl"
                value={form.name_ar}
                onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="p-price" className="block font-semibold uppercase mb-1">
                {t.admin.fields.price} *
              </label>
              <input
                id="p-price"
                type="number"
                min={0}
                step="0.01"
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="p-stock" className="block font-semibold uppercase mb-1">
                {t.admin.fields.stock} *
              </label>
              <input
                id="p-stock"
                type="number"
                min={0}
                step="1"
                required
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="p-badge" className="block font-semibold uppercase mb-1">
                {t.admin.fields.badge}
              </label>
              <select
                id="p-badge"
                value={form.badge}
                onChange={(e) => setForm({ ...form, badge: e.target.value })}
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                <option value="BESTSELLER">BESTSELLER</option>
                <option value="NEW">NEW</option>
                <option value="LIMITED">LIMITED</option>
                <option value="GIFT READY">GIFT READY</option>
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 font-semibold uppercase">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  className="h-4 w-4 accent-[#08414A]"
                />
                {t.admin.fields.featured}
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="p-desc-en" className="block font-semibold uppercase mb-1">
              {t.admin.fields.descEn} *
            </label>
            <textarea
              id="p-desc-en"
              rows={2}
              required
              value={form.description_en}
              onChange={(e) => setForm({ ...form, description_en: e.target.value })}
              className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="p-desc-ar" className="block font-semibold uppercase mb-1">
              {t.admin.fields.descAr}
            </label>
            <textarea
              id="p-desc-ar"
              rows={2}
              dir="rtl"
              value={form.description_ar}
              onChange={(e) => setForm({ ...form, description_ar: e.target.value })}
              className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
            />
          </div>

          {/* Image Upload + URL + Preset Gallery */}
          <div className="rounded-sm border border-[#E8E4DC] bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="p-img" className="font-semibold uppercase">
                {t.admin.fields.imageUrl} *
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#08414A] px-3 py-1.5 font-semibold text-[#F7F5EF] hover:bg-[#0E5B63]">
                <Upload className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>{uploading ? "..." : t.admin.uploadImage}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="visually-hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                />
              </label>
            </div>

            <div className="flex items-center gap-3">
              <img
                src={form.image_url || "/images/watch-datejust.jpg"}
                alt="Preview"
                className="h-16 w-16 shrink-0 rounded-sm border border-[#E8E4DC] bg-[#F4F1EA] object-cover"
              />
              <input
                id="p-img"
                type="text"
                required
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {PRESET_IMAGES.map((img) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setForm({ ...form, image_url: img })}
                  className={`h-10 w-10 overflow-hidden rounded-sm border-2 ${
                    form.image_url === img
                      ? "border-[#08414A]"
                      : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  <img src={img} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {formError && (
            <p role="alert" className="rounded-sm bg-[#FEF3F2] px-3 py-2 text-xs text-[#B42318]">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#B39252] py-3.5 text-xs font-semibold tracking-[0.2em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40] disabled:opacity-60"
          >
            {saving
              ? "..."
              : editingProduct
                ? t.admin.saveProduct
                : t.admin.createProduct}
          </button>
        </form>
      </dialog>
    </div>
  );
}
