"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import {
  CASE_MATERIAL_OPTIONS,
  CASE_SIZE_OPTIONS,
  DIAL_COLOR_OPTIONS,
  FRAGRANCE_TYPE_OPTIONS,
  GENDER_OPTIONS,
  GIFT_INCLUDES_OPTIONS,
  GIFT_PRESENTATION_OPTIONS,
  GIFT_RIBBON_OPTIONS,
  LONGEVITY_OPTIONS,
  MOVEMENT_OPTIONS,
  ORIGIN_OPTIONS,
  PERFUME_BASE_NOTES,
  PERFUME_HEART_NOTES,
  PERFUME_TOP_NOTES,
  STRAP_TYPE_OPTIONS,
  VOLUME_OPTIONS,
  WALLET_CAPACITY_OPTIONS,
  WALLET_COLOR_OPTIONS,
  WALLET_MATERIAL_OPTIONS,
  WARRANTY_OPTIONS,
  WATER_RESISTANCE_OPTIONS,
  type SelectOption,
} from "@/constants/productDetails";
import type { Category, Locale, ProductDetails } from "@/types";

interface ProductDetailsFieldsProps {
  category: Category;
  details: ProductDetails;
  onChange: (next: ProductDetails) => void;
  locale: Locale;
}

function SelectField({
  id,
  label,
  value,
  options,
  locale,
  onChange,
}: {
  id: string;
  label: string;
  value: string | undefined;
  options: SelectOption[];
  locale: Locale;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block font-semibold uppercase mb-1 text-[11px]">
        {label}
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-sm border border-[#D4AF37]/50 bg-white px-3 py-2 text-xs sm:text-sm"
      >
        <option value="">— {locale === "ar" ? "اختر" : "Select"} —</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {locale === "ar" ? opt.labelAr : opt.labelEn}
          </option>
        ))}
      </select>
    </div>
  );
}

function NoteChipSelector({
  label,
  presets,
  selected,
  locale,
  onChange,
}: {
  label: string;
  presets: string[];
  selected: string[];
  locale: Locale;
  onChange: (next: string[]) => void;
}) {
  const [customNote, setCustomNote] = useState("");
  const allOptions = Array.from(new Set([...presets, ...selected]));

  const toggle = (note: string) => {
    if (selected.includes(note)) {
      onChange(selected.filter((n) => n !== note));
    } else {
      onChange([...selected, note]);
    }
  };

  const addCustom = () => {
    const trimmed = customNote.trim();
    if (!trimmed) return;
    if (!selected.includes(trimmed)) {
      onChange([...selected, trimmed]);
    }
    setCustomNote("");
  };

  return (
    <div className="space-y-1.5">
      <p className="font-semibold uppercase text-[11px]">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {allOptions.map((note) => {
          const active = selected.includes(note);
          return (
            <button
              key={note}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(note)}
              className={`rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? "border-[#08414A] bg-[#08414A] text-[#F7F5EF]"
                  : "border-[#E8E4DC] bg-white text-[#5C5A55] hover:border-[#B39252]"
              }`}
            >
              {note}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5 pt-1">
        <input
          type="text"
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustom();
            }
          }}
          placeholder={locale === "ar" ? "إضافة نوتة مخصصة..." : "Add custom note..."}
          className="flex-1 rounded-sm border border-[#E8E4DC] bg-white px-2.5 py-1 text-xs"
        />
        <button
          type="button"
          onClick={addCustom}
          className="inline-flex items-center gap-1 rounded-sm border border-[#08414A]/30 px-2.5 py-1 text-[11px] font-semibold text-[#08414A] hover:bg-[#08414A] hover:text-[#F7F5EF]"
        >
          <Plus className="h-3 w-3" />
          <span>{locale === "ar" ? "إضافة" : "Add"}</span>
        </button>
      </div>
    </div>
  );
}

export function ProductDetailsFields({
  category,
  details,
  onChange,
  locale,
}: ProductDetailsFieldsProps) {
  const update = <K extends keyof ProductDetails>(
    key: K,
    val: ProductDetails[K]
  ) => {
    onChange({
      ...details,
      [key]: val || undefined,
    });
  };

  return (
    <div className="rounded-sm border border-[#E8E4DC] bg-[#F7F5EF]/60 p-4 space-y-4">
      <p className="font-semibold uppercase tracking-wider text-[11px] text-[#08414A]">
        {locale === "ar"
          ? "تفاصيل ومواصفات المنتج (قوائم اختيار)"
          : "Product Specifications & Details (Selections)"}
      </p>

      {/* Common Structured Selections */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SelectField
          id="d-gender"
          label={locale === "ar" ? "الفئة" : "Gender"}
          value={details.gender}
          options={GENDER_OPTIONS}
          locale={locale}
          onChange={(v) =>
            update("gender", (v || undefined) as ProductDetails["gender"])
          }
        />
        <SelectField
          id="d-origin"
          label={locale === "ar" ? "بلد المنشأ" : "Origin"}
          value={details.origin}
          options={ORIGIN_OPTIONS}
          locale={locale}
          onChange={(v) => update("origin", v)}
        />
        <SelectField
          id="d-warranty"
          label={locale === "ar" ? "الضمان" : "Warranty"}
          value={details.warranty}
          options={WARRANTY_OPTIONS}
          locale={locale}
          onChange={(v) => update("warranty", v)}
        />
      </div>

      {/* Category-Specific Structured Selections */}
      {category === "perfumes" && (
        <div className="space-y-4 border-t border-[#E8E4DC] pt-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SelectField
              id="d-frag-type"
              label={locale === "ar" ? "نوع العطر" : "Fragrance Type"}
              value={details.fragranceType}
              options={FRAGRANCE_TYPE_OPTIONS}
              locale={locale}
              onChange={(v) => update("fragranceType", v)}
            />
            <SelectField
              id="d-volume"
              label={locale === "ar" ? "الحجم" : "Volume"}
              value={details.volume}
              options={VOLUME_OPTIONS}
              locale={locale}
              onChange={(v) => update("volume", v)}
            />
            <SelectField
              id="d-longevity"
              label={locale === "ar" ? "الثبات" : "Longevity"}
              value={details.longevity}
              options={LONGEVITY_OPTIONS}
              locale={locale}
              onChange={(v) => update("longevity", v)}
            />
          </div>

          <NoteChipSelector
            label={locale === "ar" ? "المقدمة العطرية" : "Top Notes"}
            presets={PERFUME_TOP_NOTES}
            selected={details.topNotes ?? []}
            locale={locale}
            onChange={(next) => update("topNotes", next.length ? next : undefined)}
          />
          <NoteChipSelector
            label={locale === "ar" ? "قلب العطر" : "Heart Notes"}
            presets={PERFUME_HEART_NOTES}
            selected={details.heartNotes ?? []}
            locale={locale}
            onChange={(next) => update("heartNotes", next.length ? next : undefined)}
          />
          <NoteChipSelector
            label={locale === "ar" ? "قاعدة العطر" : "Base Notes"}
            presets={PERFUME_BASE_NOTES}
            selected={details.baseNotes ?? []}
            locale={locale}
            onChange={(next) => update("baseNotes", next.length ? next : undefined)}
          />
        </div>
      )}

      {category === "watches" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[#E8E4DC] pt-3">
          <SelectField
            id="d-movement"
            label={locale === "ar" ? "آلية الحركة" : "Movement"}
            value={details.movement}
            options={MOVEMENT_OPTIONS}
            locale={locale}
            onChange={(v) => update("movement", v)}
          />
          <SelectField
            id="d-case-mat"
            label={locale === "ar" ? "خامة الهيكل" : "Case Material"}
            value={details.caseMaterial}
            options={CASE_MATERIAL_OPTIONS}
            locale={locale}
            onChange={(v) => update("caseMaterial", v)}
          />
          <SelectField
            id="d-dial"
            label={locale === "ar" ? "لون الميناء" : "Dial Color"}
            value={details.dialColor}
            options={DIAL_COLOR_OPTIONS}
            locale={locale}
            onChange={(v) => update("dialColor", v)}
          />
          <SelectField
            id="d-case-size"
            label={locale === "ar" ? "مقاس الهيكل" : "Case Size"}
            value={details.caseSize}
            options={CASE_SIZE_OPTIONS}
            locale={locale}
            onChange={(v) => update("caseSize", v)}
          />
          <SelectField
            id="d-water"
            label={locale === "ar" ? "مقاومة الماء" : "Water Resistance"}
            value={details.waterResistance}
            options={WATER_RESISTANCE_OPTIONS}
            locale={locale}
            onChange={(v) => update("waterResistance", v)}
          />
          <SelectField
            id="d-strap"
            label={locale === "ar" ? "نوع السوار" : "Strap / Bracelet"}
            value={details.strapType}
            options={STRAP_TYPE_OPTIONS}
            locale={locale}
            onChange={(v) => update("strapType", v)}
          />
        </div>
      )}

      {category === "wallets" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[#E8E4DC] pt-3">
          <SelectField
            id="d-material"
            label={locale === "ar" ? "الخامة" : "Material"}
            value={details.material}
            options={WALLET_MATERIAL_OPTIONS}
            locale={locale}
            onChange={(v) => update("material", v)}
          />
          <SelectField
            id="d-color"
            label={locale === "ar" ? "اللون" : "Color"}
            value={details.color}
            options={WALLET_COLOR_OPTIONS}
            locale={locale}
            onChange={(v) => update("color", v)}
          />
          <SelectField
            id="d-capacity"
            label={locale === "ar" ? "السعة" : "Capacity"}
            value={details.capacity}
            options={WALLET_CAPACITY_OPTIONS}
            locale={locale}
            onChange={(v) => update("capacity", v)}
          />
        </div>
      )}

      {category === "gifts" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[#E8E4DC] pt-3">
          <SelectField
            id="d-presentation"
            label={locale === "ar" ? "التقديم" : "Presentation"}
            value={details.presentation}
            options={GIFT_PRESENTATION_OPTIONS}
            locale={locale}
            onChange={(v) => update("presentation", v)}
          />
          <SelectField
            id="d-includes"
            label={locale === "ar" ? "المحتويات" : "Includes"}
            value={details.includes}
            options={GIFT_INCLUDES_OPTIONS}
            locale={locale}
            onChange={(v) => update("includes", v)}
          />
          <SelectField
            id="d-ribbon"
            label={locale === "ar" ? "التغليف والبطاقة" : "Gift Ribbon & Card"}
            value={details.giftRibbon}
            options={GIFT_RIBBON_OPTIONS}
            locale={locale}
            onChange={(v) => update("giftRibbon", v)}
          />
        </div>
      )}
    </div>
  );
}
