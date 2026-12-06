"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Globe,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { formatPrice } from "@/lib/utils/format";
import { BrandLogo } from "@/components/common/BrandLogo";
import { useOpal } from "@/context/OpalContext";
import type {
  Category,
  Order,
  OrderStatus,
  Product,
  ProductBadge,
  ProductDetails,
} from "@/types";
import { AdminAnalytics } from "./AdminAnalytics";
import { AdminInventoryView } from "./AdminInventoryView";
import { AdminOrdersView } from "./AdminOrdersView";
import { ProductDetailsFields } from "./ProductDetailsFields";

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
  sku: "",
  name_en: "",
  name_ar: "",
  description_en: "",
  description_ar: "",
  category: "watches" as Category,
  price: "350",
  stock: "10",
  badge: "" as string,
  image_url: "/images/watch-datejust.jpg",
  gallery_images: ["/images/watch-datejust.jpg"] as string[],
  details: {} as ProductDetails,
  isFeatured: false,
};

export function AdminClient({
  initialProducts,
  initialOrders,
}: AdminClientProps) {
  const { locale, toggleLocale, t, user, refreshSession, logout, showToast } =
    useOpal();

  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [activeTab, setActiveTab] = useState<
    "overview" | "inventory" | "orders"
  >("overview");
  const [syncing, setSyncing] = useState(false);

  // Admin Login Form (when not signed in as admin)
  const [loginEmail, setLoginEmail] = useState("admin@opal.luxury");
  const [loginPassword, setLoginPassword] = useState("OpalAdmin2026!");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Add / Edit Product Dialog
  const productDialogRef = useRef<HTMLDialogElement>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [galleryUrlInput, setGalleryUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Modern Delete Confirmation Dialog
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAdminData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setSyncing(true);
    try {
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
    } finally {
      if (showSpinner) setSyncing(false);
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
    setGalleryUrlInput("");
    setFormError(null);
    productDialogRef.current?.showModal();
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    const gallery = Array.from(
      new Set([p.image_url, ...(p.gallery_images || [])].filter(Boolean))
    );
    setForm({
      brand: p.brand,
      sku: p.sku || "",
      name_en: p.name_en,
      name_ar: p.name_ar,
      description_en: p.description_en,
      description_ar: p.description_ar,
      category: p.category,
      price: String(p.price),
      stock: String(p.stock),
      badge: p.badge || "",
      image_url: p.image_url,
      gallery_images: gallery,
      details: p.details || {},
      isFeatured: Boolean(p.isFeatured),
    });
    setGalleryUrlInput("");
    setFormError(null);
    productDialogRef.current?.showModal();
  };

  const handleFileUpload = async (
    file: File | undefined,
    mode: "primary" | "gallery" = "primary"
  ) => {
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
        setForm((prev) => {
          const nextGallery = Array.from(
            new Set([...prev.gallery_images, data.url])
          );
          return {
            ...prev,
            image_url: mode === "primary" ? data.url : prev.image_url,
            gallery_images:
              mode === "primary"
                ? Array.from(new Set([data.url, ...prev.gallery_images]))
                : nextGallery,
          };
        });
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
      sku: form.sku,
      name_en: form.name_en,
      name_ar: form.name_ar || form.name_en,
      description_en: form.description_en,
      description_ar: form.description_ar || form.description_en,
      category: form.category,
      price: Number(form.price),
      stock: Number.parseInt(form.stock, 10),
      badge: (form.badge || null) as ProductBadge,
      image_url: form.image_url,
      gallery_images: Array.from(
        new Set([form.image_url, ...form.gallery_images].filter(Boolean))
      ),
      details: form.details,
      isFeatured: form.isFeatured,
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
    patch: Partial<{ price: number; stock: number; isFeatured: boolean }>
  ): Promise<boolean> => {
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
      if (patch.isFeatured !== undefined && Object.keys(patch).length === 1) {
        showToast(
          patch.isFeatured
            ? locale === "ar"
              ? "تمت إضافته إلى المنتجات المميزة"
              : "Added to Featured Products"
            : locale === "ar"
              ? "تمت إزالته من المنتجات المميزة"
              : "Removed from Featured Products"
        );
      } else {
        showToast(locale === "ar" ? "تم الحفظ" : "Saved");
      }
      return true;
    }
    return false;
  };

  const openDeleteModal = (product: Product) => {
    setDeleteTarget(product);
    deleteDialogRef.current?.showModal();
  };

  const closeDeleteModal = () => {
    deleteDialogRef.current?.close();
    setDeleteTarget(null);
  };

  const confirmDeleteProduct = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/products/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
        closeDeleteModal();
        showToast(locale === "ar" ? "تم حذف المنتج" : "Product deleted");
      }
    } finally {
      setDeleting(false);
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

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center ivory-marble-bg px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-[#D4AF37]/40 bg-white overflow-hidden shadow-xl">
          <div className="opal-marble-bg px-6 py-7 text-center text-[#F7F5EF]">
            <BrandLogo
              surface="dark"
              size="xl"
              priority
              locale={locale}
              className="mx-auto"
            />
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
                className="w-full rounded-lg border border-[#D4AF37]/50 px-3 py-2.5 text-sm"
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
                className="w-full rounded-lg border border-[#D4AF37]/50 px-3 py-2.5 text-sm"
              />
            </div>

            {loginError && (
              <p role="alert" className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-xs text-[#B42318]">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-lg bg-[#08414A] py-3 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63]"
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
    <div className="min-h-dvh bg-[#F5F3EE] flex flex-col">
      {/* Modern Sticky Admin Workspace Bar */}
      <header className="sticky top-0 z-30 border-b border-[#D4AF37]/30 bg-[#052E35]/95 backdrop-blur-md text-[#F7F5EF]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <Link
              href="/"
              className="shrink-0 rounded-lg"
              aria-label={
                locale === "ar"
                  ? "العودة إلى واجهة متجر أوبال"
                  : "OPAL Storefront"
              }
            >
              <BrandLogo
                surface="dark"
                size="sm"
                showWordmark
                hideWordmarkOnSmallMobile
                priority
                locale={locale}
              />
            </Link>
            <div className="border-s border-[#D4AF37]/30 ps-3.5 sm:ps-4">
              <h1 className="font-serif-luxury text-base sm:text-lg font-semibold tracking-[0.14em] uppercase flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#D4AF37]" />
                {t.admin.title}
              </h1>
              <p className="hidden sm:block text-[11px] text-[#E8E4DC]/75">
                {t.admin.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B39252] px-3.5 py-2 font-semibold text-[#F7F5EF] hover:bg-[#9F7E40] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.admin.addProduct}</span>
            </button>

            <button
              type="button"
              onClick={() => loadAdminData(true)}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10 transition-colors"
              aria-label="Refresh admin data"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#D4AF37] ${syncing ? "animate-spin" : ""}`}
              />
              <span className="hidden md:inline">
                {locale === "ar" ? "تحديث" : "Sync"}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10 transition-colors"
            >
              <Globe className="h-3.5 w-3.5 text-[#D4AF37]" />
              {locale === "en" ? "عربي" : "EN"}
            </button>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.admin.backToStore}</span>
            </Link>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-white/5 px-3 py-2 font-semibold text-[#F7F5EF] hover:bg-white/15 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span className="hidden sm:inline">{t.auth.signOut}</span>
            </button>
          </div>
        </div>

        {/* Modern Segmented Navigation Bar */}
        <div className="border-t border-white/10 bg-[#08414A]/80">
          <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 sm:px-6 overflow-x-auto">
            <div role="tablist" aria-label="Admin workspace sections" className="flex items-center gap-2">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "overview"}
                onClick={() => setActiveTab("overview")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-colors ${
                  activeTab === "overview"
                    ? "bg-[#F7F5EF] text-[#08414A] shadow-xs"
                    : "text-[#E8E4DC] hover:bg-white/10"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>{t.admin.tabs.overview}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "inventory"}
                onClick={() => setActiveTab("inventory")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-colors ${
                  activeTab === "inventory"
                    ? "bg-[#F7F5EF] text-[#08414A] shadow-xs"
                    : "text-[#E8E4DC] hover:bg-white/10"
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                <span>{t.admin.tabs.inventory}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    activeTab === "inventory"
                      ? "bg-[#08414A] text-[#D4AF37]"
                      : "bg-white/15 text-[#F7F5EF]"
                  }`}
                >
                  {products.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "orders"}
                onClick={() => setActiveTab("orders")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-colors ${
                  activeTab === "orders"
                    ? "bg-[#F7F5EF] text-[#08414A] shadow-xs"
                    : "text-[#E8E4DC] hover:bg-white/10"
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>{t.admin.tabs.orders}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    activeTab === "orders"
                      ? "bg-[#08414A] text-[#D4AF37]"
                      : "bg-white/15 text-[#F7F5EF]"
                  }`}
                >
                  {orders.length}
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6">
        {activeTab === "overview" && (
          <AdminAnalytics
            products={products}
            orders={orders}
            locale={locale}
            onQuickRestock={(p, nextStock) =>
              handleQuickPatch(p, { stock: nextStock })
            }
            onEditProduct={openEditModal}
            onOrderStatus={handleOrderStatus}
            onGoToOrders={() => setActiveTab("orders")}
            onGoToInventory={() => setActiveTab("inventory")}
          />
        )}

        {activeTab === "inventory" && (
          <AdminInventoryView
            products={products}
            locale={locale}
            searchPlaceholder={t.header.searchPlaceholder}
            addProductLabel={t.admin.addProduct}
            deleteProductLabel={t.admin.deleteProduct}
            onCreateProduct={openCreateModal}
            onEditProduct={openEditModal}
            onDeleteProduct={openDeleteModal}
            onQuickPatch={handleQuickPatch}
          />
        )}

        {activeTab === "orders" && (
          <AdminOrdersView
            orders={orders}
            products={products}
            locale={locale}
            onOrderStatus={handleOrderStatus}
            onOrderCreated={async (created) => {
              await loadAdminData();
              showToast(
                locale === "ar"
                  ? `تم إنشاء الطلب اليدوي ${created.order_number}`
                  : `Manual order ${created.order_number} created`
              );
            }}
          />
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

            <div>
              <label htmlFor="p-sku" className="block font-semibold uppercase mb-1">
                {t.admin.fields.sku}
              </label>
              <input
                id="p-sku"
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="OPL-WATCH-001"
                className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2 pt-1">
              <label
                htmlFor="p-featured"
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-4 py-3 transition-colors ${
                  form.isFeatured
                    ? "border-[#D4AF37] bg-[#D4AF37]/10"
                    : "border-[#E8E4DC] bg-white hover:border-[#D4AF37]/60"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      form.isFeatured
                        ? "border-[#D4AF37] bg-[#08414A] text-[#D4AF37]"
                        : "border-[#E8E4DC] bg-[#F7F5EF] text-[#5C5A55]"
                    }`}
                  >
                    <Star
                      className="h-4 w-4"
                      fill={form.isFeatured ? "currentColor" : "none"}
                    />
                  </span>
                  <div>
                    <span className="block font-semibold uppercase tracking-wider text-[#1F1F1F]">
                      {t.admin.fields.featured}
                    </span>
                    <span className="block text-[11px] font-normal text-[#5C5A55]">
                      {t.admin.fields.featuredHint}
                    </span>
                  </div>
                </div>
                <input
                  id="p-featured"
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) =>
                    setForm({ ...form, isFeatured: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#08414A]"
                />
              </label>
            </div>
          </div>

          {/* Structured Product Details (Dropdowns & Multi-Select Chips) */}
          <ProductDetailsFields
            category={form.category}
            details={form.details}
            locale={locale}
            onChange={(nextDetails) => setForm({ ...form, details: nextDetails })}
          />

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

          {/* Primary Image + Multi-Image Gallery Manager */}
          <div className="rounded-sm border border-[#E8E4DC] bg-white p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="p-img" className="font-semibold uppercase">
                {t.admin.fields.imageUrl} *
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#08414A] px-3 py-1.5 font-semibold text-[#F7F5EF] hover:bg-[#0E5B63]">
                  <Upload className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>{uploading ? "..." : t.admin.uploadImage}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="visually-hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0], "primary")}
                  />
                </label>

                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#08414A] px-3 py-1.5 font-semibold text-[#08414A] hover:bg-[#08414A] hover:text-[#F7F5EF]">
                  <Plus className="h-3.5 w-3.5" />
                  <span>{uploading ? "..." : t.admin.fields.addGalleryImage}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="visually-hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0], "gallery")}
                  />
                </label>
              </div>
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
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    image_url: val,
                    gallery_images: Array.from(
                      new Set([val, ...prev.gallery_images].filter(Boolean))
                    ),
                  }));
                }}
                className="w-full rounded-sm border border-[#D4AF37]/50 px-3 py-2 text-sm"
              />
            </div>

            {/* Active Gallery Thumbnails */}
            <div className="space-y-2 border-t border-[#E8E4DC] pt-3">
              <p className="font-semibold uppercase text-[11px] text-[#08414A]">
                {t.admin.fields.gallery} ({form.gallery_images.length})
              </p>

              <div className="flex flex-wrap gap-2.5">
                {form.gallery_images.map((imgUrl, idx) => {
                  const isPrimary = form.image_url === imgUrl;
                  return (
                    <div
                      key={`${imgUrl}-${idx}`}
                      className={`relative group h-16 w-16 rounded-sm border-2 overflow-hidden ${
                        isPrimary ? "border-[#08414A]" : "border-[#E8E4DC]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, image_url: imgUrl }))}
                        title={isPrimary ? "Primary image" : "Click to set as primary"}
                        className="h-full w-full"
                      >
                        <img src={imgUrl} alt="" className="h-full w-full object-cover" />
                      </button>
                      {!isPrimary && (
                        <button
                          type="button"
                          aria-label="Remove gallery image"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              gallery_images: prev.gallery_images.filter(
                                (u) => u !== imgUrl
                              ),
                            }))
                          }
                          className="absolute top-0.5 inset-e-0.5 rounded-full bg-[#B42318] p-0.5 text-white opacity-90 hover:opacity-100"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={galleryUrlInput}
                  onChange={(e) => setGalleryUrlInput(e.target.value)}
                  placeholder="/images/... or https://..."
                  className="flex-1 rounded-sm border border-[#E8E4DC] px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const url = galleryUrlInput.trim();
                    if (!url) return;
                    setForm((prev) => ({
                      ...prev,
                      gallery_images: Array.from(new Set([...prev.gallery_images, url])),
                    }));
                    setGalleryUrlInput("");
                  }}
                  className="rounded-sm border border-[#08414A]/40 px-3 py-1.5 text-[11px] font-semibold text-[#08414A] hover:bg-[#08414A] hover:text-[#F7F5EF]"
                >
                  + Add URL
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-[#E8E4DC] pt-3">
              {PRESET_IMAGES.map((img) => {
                const inGallery = form.gallery_images.includes(img);
                return (
                  <button
                    key={img}
                    type="button"
                    title="Click to toggle in gallery"
                    onClick={() =>
                      setForm((prev) => {
                        const exists = prev.gallery_images.includes(img);
                        if (exists && prev.image_url !== img) {
                          return {
                            ...prev,
                            gallery_images: prev.gallery_images.filter((u) => u !== img),
                          };
                        }
                        return {
                          ...prev,
                          gallery_images: Array.from(new Set([...prev.gallery_images, img])),
                        };
                      })
                    }
                    className={`h-10 w-10 overflow-hidden rounded-sm border-2 ${
                      inGallery
                        ? "border-[#08414A]"
                        : "border-transparent opacity-65 hover:opacity-100"
                    }`}
                  >
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  </button>
                );
              })}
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

      {/* Modern Delete Confirmation Dialog */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-confirm-title"
        closedby="any"
        onClose={() => setDeleteTarget(null)}
        onClick={(e) => {
          if (e.target === deleteDialogRef.current) closeDeleteModal();
        }}
        className="w-full max-w-md rounded-xl bg-white p-0 shadow-2xl"
      >
        {deleteTarget && (
          <div className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E8E4DC] bg-[#FEF3F2] px-6 py-4">
              <div className="flex items-center gap-2.5 text-[#B42318]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#B42318]/10">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <h1
                  id="delete-confirm-title"
                  className="font-serif-luxury text-lg font-semibold text-[#7A271A]"
                >
                  {locale === "ar" ? "تأكيد حذف المنتج" : "Confirm Piece Deletion"}
                </h1>
              </div>
              <button
                type="button"
                onClick={closeDeleteModal}
                className="rounded-md p-1 text-[#7A271A] hover:bg-[#B42318]/10"
                aria-label={t.checkout.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <p className="text-sm text-[#46443F] leading-relaxed">
                {t.admin.confirmDelete}
              </p>

              <div className="flex items-center gap-3.5 rounded-lg border border-[#E8E4DC] bg-[#F7F5EF]/70 p-3">
                <img
                  src={deleteTarget.image_url}
                  alt={deleteTarget.name_en}
                  className="h-14 w-14 rounded-md border border-[#E8E4DC] bg-white object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold tracking-widest text-[#B39252] uppercase">
                    {deleteTarget.brand}
                  </p>
                  <p className="font-serif-luxury text-base font-semibold text-[#1F1F1F] truncate">
                    {locale === "ar" ? deleteTarget.name_ar : deleteTarget.name_en}
                  </p>
                  <p className="text-xs text-[#5C5A55]">
                    {formatPrice(deleteTarget.price)} · {deleteTarget.stock}{" "}
                    {locale === "ar" ? "في المخزون" : "in stock"}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  autoFocus
                  onClick={closeDeleteModal}
                  disabled={deleting}
                  className="rounded-lg border border-[#E8E4DC] bg-white px-4 py-2.5 text-xs font-semibold text-[#1F1F1F] hover:bg-[#F7F5EF]"
                >
                  {locale === "ar" ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteProduct}
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B42318] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#912018] disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {deleting
                      ? "..."
                      : locale === "ar"
                        ? "حذف نهائي"
                        : "Delete Piece"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
