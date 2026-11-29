"use client";

import React from "react";
import type { Locale, ProductVariationGroup } from "@/types";

interface ProductVariationsProps {
  variations: ProductVariationGroup[];
  selected: Record<string, string>;
  onSelect: (groupId: string, value: string) => void;
  locale: Locale;
  compact?: boolean;
}

/**
 * Extensible variation selector.
 * Currently dormant when products have no variations (variations = []),
 * and ready to render pill selectors or compact sticky dropdowns as soon as variants are defined.
 */
export function ProductVariations({
  variations,
  selected,
  onSelect,
  locale,
  compact = false,
}: ProductVariationsProps) {
  if (!variations || variations.length === 0) {
    return null;
  }

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {variations.map((group) => {
          const groupLabel =
            locale === "ar" && group.name_ar ? group.name_ar : group.name;
          return (
            <select
              key={group.id}
              aria-label={groupLabel}
              value={selected[group.id] ?? group.options[0]?.value ?? ""}
              onChange={(e) => onSelect(group.id, e.target.value)}
              className="border border-[#E8E4DC] bg-white px-3 py-2 text-xs font-medium text-[#1F1F1F]"
            >
              {group.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {locale === "ar" && opt.label_ar ? opt.label_ar : opt.label}
                </option>
              ))}
            </select>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {variations.map((group) => {
        const groupLabel =
          locale === "ar" && group.name_ar ? group.name_ar : group.name;
        const currentValue = selected[group.id] ?? group.options[0]?.value;
        return (
          <div key={group.id} className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-[#5C5A55] min-w-[60px]">
              {groupLabel}:
            </span>
            <div className="flex flex-wrap gap-2">
              {group.options.map((opt) => {
                const isSelected = currentValue === opt.value;
                const label =
                  locale === "ar" && opt.label_ar ? opt.label_ar : opt.label;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelect(group.id, opt.value)}
                    className={`border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isSelected
                        ? "border-[#08414A] bg-[#08414A] text-[#F7F5EF]"
                        : "border-[#E8E4DC] bg-white text-[#1F1F1F] hover:border-[#B39252]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
