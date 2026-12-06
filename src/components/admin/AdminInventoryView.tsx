"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Check,
  Edit3,
  ExternalLink,
  ImageIcon,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import {
  buildSummarySpecs,
  getCategoryDisplayLabel,
} from "@/constants/productDetails";
import { formatPrice } from "@/lib/utils/format";
import type { Category, Locale, Product } from "@/types";

interface AdminInventoryViewProps {
  products: Product[];
  locale: Locale;
  searchPlaceholder: string;
  addProductLabel: string;
  deleteProductLabel: string;
  onCreateProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => void;
  onQuickPatch: (
    product: Product,
    patch: Partial<{ price: number; stock: number; isFeatured: boolean }>
  ) => Promise<boolean>;
}

type ProductSortCol =
  | "name"
  | "category"
  | "price"
  | "stock"
  | "value"
  | "featured";

interface RowDraft {
  price?: string;
  stock?: number;
}

export function AdminInventoryView({
  products,
  locale,
  searchPlaceholder,
  addProductLabel,
  deleteProductLabel,
  onCreateProduct,
  onEditProduct,
  onDeleteProduct,
  onQuickPatch,
}: AdminInventoryViewProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<Category | "all">("all");
  const [stockFilter, setStockFilter] = useState<
    "all" | "healthy" | "low" | "out"
  >("all");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [sortCol, setSortCol] = useState<ProductSortCol>("stock");
  const [sortDir, setSortDir] = useState<"ascending" | "descending">(
    "ascending"
  );
  const [sortAnnouncement, setSortAnnouncement] = useState("");

  // Unsaved inline edits for price & stock (only persisted when admin clicks Save / Submit)
  const [drafts, setDrafts] = useState<Record<number, RowDraft>>({});
  const [savingIds, setSavingIds] = useState<Record<number, boolean>>({});
  const [togglingFeaturedIds, setTogglingFeaturedIds] = useState<
    Record<number, boolean>
  >({});
  const [savingAll, setSavingAll] = useState(false);

  const featuredCount = useMemo(
    () => products.filter((p) => p.isFeatured).length,
    [products]
  );

  const handleToggleFeatured = async (p: Product) => {
    if (togglingFeaturedIds[p.id]) return;
    setTogglingFeaturedIds((prev) => ({ ...prev, [p.id]: true }));
    try {
      await onQuickPatch(p, { isFeatured: !p.isFeatured });
    } finally {
      setTogglingFeaturedIds((prev) => ({ ...prev, [p.id]: false }));
    }
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products]);

  const getEffectiveDraft = (p: Product) => {
    const d = drafts[p.id];
    const priceStr = d?.price !== undefined ? d.price : String(p.price);
    const parsedPrice = Number(priceStr);
    const stockVal = d?.stock !== undefined ? d.stock : p.stock;
    const priceChanged =
      d?.price !== undefined &&
      priceStr.trim() !== "" &&
      Number.isFinite(parsedPrice) &&
      parsedPrice >= 0 &&
      parsedPrice !== p.price;
    const stockChanged = d?.stock !== undefined && stockVal !== p.stock;
    const isDirty = priceChanged || stockChanged;

    return {
      priceStr,
      parsedPrice,
      stockVal,
      priceChanged,
      stockChanged,
      isDirty,
    };
  };

  const dirtyProducts = useMemo(
    () => products.filter((p) => getEffectiveDraft(p).isDirty),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, drafts]
  );

  const updateDraftPrice = (p: Product, nextPriceStr: string) => {
    setDrafts((prev) => ({
      ...prev,
      [p.id]: { ...prev[p.id], price: nextPriceStr },
    }));
  };

  const updateDraftStock = (p: Product, nextStock: number) => {
    const safeStock = Math.max(0, Math.trunc(nextStock));
    setDrafts((prev) => ({
      ...prev,
      [p.id]: { ...prev[p.id], stock: safeStock },
    }));
  };

  const discardDraft = (productId: number) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  };

  const submitRowDraft = async (p: Product) => {
    const { parsedPrice, stockVal, priceChanged, stockChanged, isDirty } =
      getEffectiveDraft(p);
    if (!isDirty) return;

    const patch: Partial<{ price: number; stock: number }> = {};
    if (priceChanged) patch.price = parsedPrice;
    if (stockChanged) patch.stock = stockVal;

    setSavingIds((prev) => ({ ...prev, [p.id]: true }));
    try {
      const ok = await onQuickPatch(p, patch);
      if (ok) discardDraft(p.id);
    } finally {
      setSavingIds((prev) => ({ ...prev, [p.id]: false }));
    }
  };

  const submitAllDrafts = async () => {
    if (dirtyProducts.length === 0) return;
    setSavingAll(true);
    try {
      await Promise.all(dirtyProducts.map((p) => submitRowDraft(p)));
    } finally {
      setSavingAll(false);
    }
  };

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = products.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter)
        return false;
      if (featuredOnly && !p.isFeatured) return false;
      if (stockFilter === "healthy" && p.stock <= 5) return false;
      if (stockFilter === "low" && (p.stock > 5 || p.stock === 0)) return false;
      if (stockFilter === "out" && p.stock !== 0) return false;
      if (q) {
        const hit =
          p.brand.toLowerCase().includes(q) ||
          p.name_en.toLowerCase().includes(q) ||
          p.name_ar.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.sku ?? "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const collator = new Intl.Collator(undefined, {
      numeric: true,
      sensitivity: "base",
    });
    const factor = sortDir === "ascending" ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (sortCol === "price") return factor * (a.price - b.price);
      if (sortCol === "stock") return factor * (a.stock - b.stock);
      if (sortCol === "value")
        return factor * (a.price * a.stock - b.price * b.stock);
      if (sortCol === "featured")
        return factor * (Number(a.isFeatured) - Number(b.isFeatured));
      if (sortCol === "category")
        return factor * collator.compare(a.category, b.category);
      const aName = `${a.brand} ${locale === "ar" ? a.name_ar : a.name_en}`;
      const bName = `${b.brand} ${locale === "ar" ? b.name_ar : b.name_en}`;
      return factor * collator.compare(aName, bName);
    });
  }, [
    products,
    search,
    categoryFilter,
    featuredOnly,
    stockFilter,
    sortCol,
    sortDir,
    locale,
  ]);

  const toggleSort = (col: ProductSortCol) => {
    const nextDir =
      sortCol === col && sortDir === "ascending" ? "descending" : "ascending";
    setSortCol(col);
    setSortDir(nextDir);
    setSortAnnouncement(
      `Sorted products by ${col}, ${nextDir}, ${visibleProducts.length} rows`
    );
  };

  const stockHealthPill = (stock: number) => {
    if (stock === 0)
      return {
        label: locale === "ar" ? "نفذت" : "Out",
        cls: "bg-red-50 text-[#B42318] border-red-200",
        bar: "bg-[#B42318] w-[4%]",
      };
    if (stock <= 5)
      return {
        label: locale === "ar" ? "منخفض" : "Low",
        cls: "bg-amber-50 text-amber-800 border-amber-200",
        bar: "bg-[#B39252] w-[28%]",
      };
    return {
      label: locale === "ar" ? "متوفر" : "Healthy",
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
      bar: "bg-[#0E5B63] w-full",
    };
  };

  return (
    <div className="space-y-5">
      {/* Modern Filter & View Toolbar */}
      <div className="rounded-xl border border-[#E8E4DC] bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", "watches", "perfumes", "wallets", "gifts"] as const).map(
              (cat) => {
                const active = categoryFilter === cat;
                const label =
                  cat === "all"
                    ? locale === "ar"
                      ? "الكل"
                      : "All"
                    : getCategoryDisplayLabel(cat, locale);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-[#08414A] bg-[#08414A] text-[#F7F5EF]"
                        : "border-[#E8E4DC] bg-[#F7F5EF]/60 text-[#5C5A55] hover:border-[#B39252]"
                    }`}
                  >
                    <span>{label}</span>
                    <span
                      className={`rounded-full px-1.5 text-[10px] ${
                        active
                          ? "bg-white/20 text-[#D4AF37]"
                          : "bg-white text-[#1F1F1F]"
                      }`}
                    >
                      {categoryCounts[cat] || 0}
                    </span>
                  </button>
                );
              }
            )}

            <span
              className="mx-1 hidden h-5 w-px bg-[#E8E4DC] sm:inline-block"
              aria-hidden="true"
            />

            <button
              type="button"
              aria-pressed={featuredOnly}
              onClick={() => setFeaturedOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                featuredOnly
                  ? "border-[#D4AF37] bg-[#D4AF37]/20 text-[#08414A]"
                  : "border-[#E8E4DC] bg-[#F7F5EF]/60 text-[#5C5A55] hover:border-[#D4AF37]"
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  featuredOnly ? "text-[#B39252]" : "text-[#B39252]/80"
                }`}
                fill={featuredOnly ? "currentColor" : "none"}
                aria-hidden="true"
              />
              <span>{locale === "ar" ? "المميزة" : "Featured"}</span>
              <span
                className={`rounded-full px-1.5 text-[10px] ${
                  featuredOnly
                    ? "bg-[#08414A] text-[#D4AF37]"
                    : "bg-white text-[#1F1F1F]"
                }`}
              >
                {featuredCount}
              </span>
            </button>
          </div>

          {/* Search, Stock Filter, View Mode, Save All, Create */}
          <div className="flex flex-wrap items-center gap-2.5">
            {dirtyProducts.length > 0 && (
              <button
                type="button"
                disabled={savingAll}
                onClick={submitAllDrafts}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#08414A] px-3.5 py-2 text-xs font-semibold text-[#F7F5EF] hover:bg-[#0E5B63] disabled:opacity-60 shadow-xs"
              >
                <Check className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>
                  {savingAll
                    ? "..."
                    : locale === "ar"
                      ? `حفظ التغييرات (${dirtyProducts.length})`
                      : `Save Changes (${dirtyProducts.length})`}
                </span>
              </button>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 inset-s-3 h-3.5 w-3.5 text-[#5C5A55]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-52 rounded-lg border border-[#E8E4DC] bg-[#F7F5EF]/50 ps-8 pe-3 py-2 text-xs focus:border-[#08414A]"
              />
            </div>

            <select
              aria-label="Filter by stock health"
              value={stockFilter}
              onChange={(e) =>
                setStockFilter(
                  e.target.value as "all" | "healthy" | "low" | "out"
                )
              }
              className="rounded-lg border border-[#E8E4DC] bg-white px-3 py-2 text-xs font-medium text-[#1F1F1F]"
            >
              <option value="all">
                {locale === "ar" ? "كل المخزون" : "All Stock"}
              </option>
              <option value="healthy">
                {locale === "ar" ? "متوفر (>5)" : "Healthy (>5)"}
              </option>
              <option value="low">
                {locale === "ar" ? "مخزون منخفض (1-5)" : "Low Stock (1-5)"}
              </option>
              <option value="out">
                {locale === "ar" ? "نفذت الكمية (0)" : "Out of Stock (0)"}
              </option>
            </select>

            <div className="inline-flex rounded-lg border border-[#E8E4DC] bg-[#F7F5EF] p-0.5">
              <button
                type="button"
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={`rounded-md p-1.5 transition-colors ${
                  viewMode === "table"
                    ? "bg-white text-[#08414A] shadow-xs"
                    : "text-[#5C5A55]"
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={`rounded-md p-1.5 transition-colors ${
                  viewMode === "grid"
                    ? "bg-white text-[#08414A] shadow-xs"
                    : "text-[#5C5A55]"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onCreateProduct}
              className="inline-flex items-center gap-2 rounded-lg bg-[#B39252] px-4 py-2 text-xs font-semibold tracking-[0.12em] text-[#F7F5EF] uppercase hover:bg-[#9F7E40] transition-colors shadow-xs"
            >
              <Plus className="h-4 w-4" />
              <span>{addProductLabel}</span>
            </button>
          </div>
        </div>
      </div>

      <div role="status" className="visually-hidden">
        {sortAnnouncement}
      </div>

      {viewMode === "table" ? (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="inventory-table-caption"
          className="overflow-x-auto rounded-xl border border-[#E8E4DC] bg-white shadow-xs"
        >
          <table className="min-w-[940px] w-full text-start text-xs">
            <caption id="inventory-table-caption" className="visually-hidden">
              Opal Products and Inventory Table
            </caption>
            <thead className="border-b border-[#E8E4DC] bg-[#F7F5EF] text-[11px] font-semibold tracking-wider text-[#5C5A55] uppercase">
              <tr>
                <th
                  scope="col"
                  aria-sort={sortCol === "name" ? sortDir : undefined}
                  className="text-start"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort("name")}
                    className="inline-flex w-full items-center gap-1.5 p-4 text-start hover:text-[#08414A]"
                  >
                    <span>{locale === "ar" ? "القطعة" : "Piece"}</span>
                    <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortCol === "category" ? sortDir : undefined}
                  className="text-start"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort("category")}
                    className="inline-flex w-full items-center gap-1.5 p-4 text-start hover:text-[#08414A]"
                  >
                    <span>{locale === "ar" ? "الفئة والمواصفات" : "Category & Specs"}</span>
                    <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortCol === "price" ? sortDir : undefined}
                  className="text-start"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort("price")}
                    className="inline-flex w-full items-center gap-1.5 p-4 text-start hover:text-[#08414A]"
                  >
                    <span>{locale === "ar" ? "السعر (JD)" : "Price (JD)"}</span>
                    <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortCol === "stock" ? sortDir : undefined}
                  className="text-start"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort("stock")}
                    className="inline-flex w-full items-center gap-1.5 p-4 text-start hover:text-[#08414A]"
                  >
                    <span>{locale === "ar" ? "المخزون" : "Stock Health"}</span>
                    <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortCol === "value" ? sortDir : undefined}
                  className="text-start"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort("value")}
                    className="inline-flex w-full items-center gap-1.5 p-4 text-start hover:text-[#08414A]"
                  >
                    <span>{locale === "ar" ? "قيمة المخزون" : "Stock Value"}</span>
                    <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortCol === "featured" ? sortDir : undefined}
                  className="text-start"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort("featured")}
                    className="inline-flex w-full items-center gap-1.5 p-4 text-start hover:text-[#08414A]"
                  >
                    <span>{locale === "ar" ? "مميز" : "Featured"}</span>
                    <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="p-4 text-end">
                  {locale === "ar" ? "إجراءات" : "Actions"}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E8E4DC]">
              {visibleProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-sm text-[#5C5A55]">
                    {locale === "ar"
                      ? "لا توجد منتجات مطابقة."
                      : "No products match your filters."}
                  </td>
                </tr>
              ) : (
                visibleProducts.map((p) => {
                  const {
                    priceStr,
                    parsedPrice,
                    stockVal,
                    isDirty,
                  } = getEffectiveDraft(p);
                  const isSaving = Boolean(savingIds[p.id]);
                  const health = stockHealthPill(stockVal);
                  const specs = buildSummarySpecs(
                    p.category,
                    p.details || {},
                    locale
                  ).slice(0, 2);
                  const effectivePriceForValue = Number.isFinite(parsedPrice)
                    ? parsedPrice
                    : p.price;

                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${
                        isDirty ? "bg-amber-50/50" : "hover:bg-[#F7F5EF]/60"
                      }`}
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-3.5">
                          <div className="relative shrink-0">
                            <img
                              src={p.image_url}
                              alt={p.name_en}
                              className="h-14 w-14 rounded-lg border border-[#E8E4DC] bg-[#F4F1EA] object-cover"
                            />
                            {p.gallery_images?.length > 1 && (
                              <span className="absolute -bottom-1 -end-1 inline-flex items-center gap-0.5 rounded-full bg-[#08414A] px-1.5 py-0.5 text-[9px] font-bold text-[#F7F5EF]">
                                <ImageIcon className="h-2.5 w-2.5" />
                                {p.gallery_images.length}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-semibold tracking-widest text-[#B39252] uppercase">
                                {p.brand}
                              </span>
                              {p.badge && (
                                <span className="rounded bg-[#08414A] px-1.5 py-0.5 text-[9px] font-semibold text-[#F7F5EF]">
                                  {p.badge}
                                </span>
                              )}
                            </div>
                            <p className="font-serif-luxury text-sm font-semibold text-[#1F1F1F]">
                              {locale === "ar" ? p.name_ar : p.name_en}
                            </p>
                            <p className="text-[11px] text-[#5C5A55]">
                              {p.sku || p.slug.toUpperCase()}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="p-4">
                        <span className="inline-block rounded-full bg-[#F4F1EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#08414A]">
                          {getCategoryDisplayLabel(p.category, locale)}
                        </span>
                        {specs.length > 0 && (
                          <p className="mt-1 text-[11px] text-[#5C5A55] max-w-[200px] truncate">
                            {specs.map((s) => s.value).join(" · ")}
                          </p>
                        )}
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={priceStr}
                            aria-label={`Price for ${p.name_en}`}
                            onChange={(e) => updateDraftPrice(p, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && isDirty) {
                                e.preventDefault();
                                submitRowDraft(p);
                              }
                            }}
                            className="w-24 rounded-lg border border-[#E8E4DC] bg-white px-2.5 py-1.5 font-semibold"
                          />
                          <span className="text-[#5C5A55] font-medium">JD</span>
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="space-y-1.5">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateDraftStock(p, stockVal - 1)}
                              className="h-7 w-7 rounded-md border border-[#E8E4DC] bg-white hover:bg-[#E8E4DC]"
                              aria-label="Decrease stock"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={0}
                              step={1}
                              value={stockVal}
                              aria-label={`Stock for ${p.name_en}`}
                              onChange={(e) => {
                                const val = Number.parseInt(
                                  e.target.value || "0",
                                  10
                                );
                                if (Number.isInteger(val) && val >= 0) {
                                  updateDraftStock(p, val);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && isDirty) {
                                  e.preventDefault();
                                  submitRowDraft(p);
                                }
                              }}
                              className="w-14 rounded-md border border-[#E8E4DC] bg-white px-1.5 py-1 text-center font-semibold"
                            />
                            <button
                              type="button"
                              onClick={() => updateDraftStock(p, stockVal + 1)}
                              className="h-7 w-7 rounded-md border border-[#E8E4DC] bg-white hover:bg-[#E8E4DC]"
                              aria-label="Increase stock"
                            >
                              +
                            </button>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${health.cls}`}
                            >
                              {health.label}
                            </span>
                          </div>
                          <div className="h-1 w-32 overflow-hidden rounded-full bg-[#F4F1EA]">
                            <div className={`h-full rounded-full ${health.bar}`} />
                          </div>
                        </div>
                      </td>

                      <td className="p-4 font-semibold text-[#1F1F1F]">
                        {formatPrice(effectivePriceForValue * stockVal)}
                      </td>

                      <td className="p-4">
                        {(() => {
                          const isToggling = Boolean(togglingFeaturedIds[p.id]);
                          const displayName =
                            locale === "ar" ? p.name_ar : p.name_en;
                          return (
                            <button
                              type="button"
                              disabled={isToggling}
                              aria-pressed={p.isFeatured}
                              aria-busy={isToggling}
                              aria-label={
                                p.isFeatured
                                  ? locale === "ar"
                                    ? `إزالة ${displayName} من المنتجات المميزة`
                                    : `Remove ${displayName} from Featured Products`
                                  : locale === "ar"
                                    ? `إضافة ${displayName} إلى المنتجات المميزة`
                                    : `Mark ${displayName} as Featured Product`
                              }
                              onClick={() => handleToggleFeatured(p)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-60 ${
                                p.isFeatured
                                  ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#8A6D35] hover:bg-[#D4AF37]/25"
                                  : "border-[#E8E4DC] bg-white text-[#5C5A55] hover:border-[#D4AF37] hover:text-[#8A6D35]"
                              }`}
                            >
                              {isToggling ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin text-[#B39252]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Star
                                  className={`h-3.5 w-3.5 ${
                                    p.isFeatured
                                      ? "text-[#D4AF37]"
                                      : "text-[#5C5A55]/70"
                                  }`}
                                  fill={p.isFeatured ? "currentColor" : "none"}
                                  aria-hidden="true"
                                />
                              )}
                              <span>
                                {p.isFeatured
                                  ? locale === "ar"
                                    ? "مميز"
                                    : "Featured"
                                  : locale === "ar"
                                    ? "تمييز"
                                    : "Feature"}
                              </span>
                            </button>
                          );
                        })()}
                      </td>

                      <td className="p-4 text-end">
                        <div className="inline-flex items-center gap-1.5">
                          {isDirty && (
                            <>
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => submitRowDraft(p)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#08414A] px-2.5 py-1.5 font-semibold text-[#F7F5EF] hover:bg-[#0E5B63] disabled:opacity-60"
                              >
                                <Check className="h-3.5 w-3.5 text-[#D4AF37]" />
                                <span>
                                  {isSaving
                                    ? "..."
                                    : locale === "ar"
                                      ? "حفظ"
                                      : "Save"}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => discardDraft(p.id)}
                                className="inline-flex items-center justify-center rounded-lg border border-[#E8E4DC] bg-white p-2 text-[#5C5A55] hover:text-[#1F1F1F]"
                                aria-label="Reset changes"
                                title="Discard changes"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          <Link
                            href={`/products/${p.slug}`}
                            target="_blank"
                            className="inline-flex items-center justify-center rounded-lg border border-[#E8E4DC] p-2 text-[#5C5A55] hover:border-[#08414A] hover:text-[#08414A]"
                            aria-label={`View ${p.name_en} page`}
                            title="View Details Page"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => onEditProduct(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#08414A]/30 px-2.5 py-1.5 font-semibold text-[#08414A] hover:bg-[#08414A] hover:text-[#F7F5EF]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>{locale === "ar" ? "تعديل" : "Edit"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(p)}
                            className="inline-flex items-center justify-center rounded-lg border border-[#B42318]/30 p-2 text-[#B42318] hover:bg-[#B42318] hover:text-white"
                            aria-label={`${deleteProductLabel} ${p.name_en}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : visibleProducts.length === 0 ? (
        <div className="rounded-xl border border-[#E8E4DC] bg-white p-10 text-center text-sm text-[#5C5A55] shadow-xs">
          {locale === "ar"
            ? "لا توجد منتجات مطابقة."
            : "No products match your filters."}
        </div>
      ) : (
        /* Modern Visual Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {visibleProducts.map((p) => {
            const { priceStr, stockVal, isDirty } = getEffectiveDraft(p);
            const isSaving = Boolean(savingIds[p.id]);
            const health = stockHealthPill(stockVal);

            return (
              <article
                key={p.id}
                className={`flex flex-col justify-between rounded-xl border bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow ${
                  isDirty ? "border-[#B39252]" : "border-[#E8E4DC]"
                }`}
              >
                <div>
                  <div className="relative aspect-[4/3] bg-[#F4F1EA]">
                    <img
                      src={p.image_url}
                      alt={p.name_en}
                      className="h-full w-full object-cover"
                    />
                    {p.badge && (
                      <span className="absolute top-3 inset-s-3 rounded bg-[#08414A] px-2 py-0.5 text-[10px] font-semibold text-[#F7F5EF]">
                        {p.badge}
                      </span>
                    )}
                    <span
                      className={`absolute top-3 inset-e-3 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${health.cls}`}
                    >
                      {stockVal} · {health.label}
                    </span>
                    {(() => {
                      const isToggling = Boolean(togglingFeaturedIds[p.id]);
                      const displayName =
                        locale === "ar" ? p.name_ar : p.name_en;
                      return (
                        <button
                          type="button"
                          disabled={isToggling}
                          aria-pressed={p.isFeatured}
                          aria-busy={isToggling}
                          aria-label={
                            p.isFeatured
                              ? locale === "ar"
                                ? `إزالة ${displayName} من المنتجات المميزة`
                                : `Remove ${displayName} from Featured Products`
                              : locale === "ar"
                                ? `إضافة ${displayName} إلى المنتجات المميزة`
                                : `Mark ${displayName} as Featured Product`
                          }
                          onClick={() => handleToggleFeatured(p)}
                          className={`absolute bottom-2.5 inset-e-2.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold shadow-xs backdrop-blur-xs transition-colors disabled:opacity-60 ${
                            p.isFeatured
                              ? "border-[#D4AF37] bg-[#08414A]/95 text-[#D4AF37] hover:bg-[#052E35]"
                              : "border-[#E8E4DC] bg-white/95 text-[#5C5A55] hover:border-[#D4AF37] hover:text-[#8A6D35]"
                          }`}
                        >
                          {isToggling ? (
                            <Loader2
                              className="h-3 w-3 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Star
                              className="h-3 w-3"
                              fill={p.isFeatured ? "currentColor" : "none"}
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {p.isFeatured
                              ? locale === "ar"
                                ? "مميز"
                                : "Featured"
                              : locale === "ar"
                                ? "تمييز"
                                : "Feature"}
                          </span>
                        </button>
                      );
                    })()}
                  </div>

                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-[#B39252]">
                      <span>{p.brand}</span>
                      <span className="text-[#5C5A55]">
                        {getCategoryDisplayLabel(p.category, locale)}
                      </span>
                    </div>
                    <h3 className="font-serif-luxury text-base font-semibold text-[#1F1F1F] line-clamp-1">
                      {locale === "ar" ? p.name_ar : p.name_en}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={priceStr}
                        aria-label={`Price for ${p.name_en}`}
                        onChange={(e) => updateDraftPrice(p, e.target.value)}
                        className="w-24 rounded-md border border-[#E8E4DC] bg-[#F7F5EF]/40 px-2 py-1 font-bold text-[#08414A]"
                      />
                      <span className="text-[#5C5A55] font-medium">JD</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#E8E4DC] bg-[#F7F5EF]/50 px-4 py-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateDraftStock(p, stockVal - 1)}
                        className="h-6 w-6 rounded border border-[#E8E4DC] bg-white hover:bg-[#E8E4DC]"
                        aria-label="Decrease stock"
                      >
                        -
                      </button>
                      <span className="px-2 font-semibold tabular-nums">
                        {stockVal}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateDraftStock(p, stockVal + 1)}
                        className="h-6 w-6 rounded border border-[#E8E4DC] bg-white hover:bg-[#E8E4DC]"
                        aria-label="Increase stock"
                      >
                        +
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/products/${p.slug}`}
                        target="_blank"
                        className="rounded border border-[#E8E4DC] bg-white p-1.5 text-[#5C5A55] hover:text-[#08414A]"
                        aria-label={`View ${p.name_en}`}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => onEditProduct(p)}
                        className="rounded border border-[#08414A]/30 bg-white px-2.5 py-1 font-semibold text-[#08414A] hover:bg-[#08414A] hover:text-[#F7F5EF]"
                      >
                        {locale === "ar" ? "تعديل" : "Edit"}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(p)}
                        className="rounded border border-[#B42318]/30 bg-white p-1.5 text-[#B42318] hover:bg-[#B42318] hover:text-white"
                        aria-label={`${deleteProductLabel} ${p.name_en}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isDirty && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => submitRowDraft(p)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-[#08414A] py-1.5 font-semibold text-[#F7F5EF] hover:bg-[#0E5B63] disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5 text-[#D4AF37]" />
                        <span>
                          {isSaving
                            ? "..."
                            : locale === "ar"
                              ? "حفظ التغييرات"
                              : "Save Changes"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => discardDraft(p.id)}
                        className="rounded-md border border-[#E8E4DC] bg-white p-1.5 text-[#5C5A55] hover:text-[#1F1F1F]"
                        aria-label="Discard changes"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
