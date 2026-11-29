import type { Category, Locale, ProductDetails } from "@/types";

export interface SelectOption<T extends string = string> {
  value: T;
  labelEn: string;
  labelAr: string;
}

export const GENDER_OPTIONS: SelectOption<"Unisex" | "Men" | "Women">[] = [
  { value: "Unisex", labelEn: "Unisex", labelAr: "للجنسين" },
  { value: "Men", labelEn: "Men", labelAr: "رجالي" },
  { value: "Women", labelEn: "Women", labelAr: "نسائي" },
];

export const ORIGIN_OPTIONS: SelectOption[] = [
  { value: "Switzerland", labelEn: "Switzerland", labelAr: "سويسرا" },
  { value: "France", labelEn: "France", labelAr: "فرنسا" },
  { value: "Italy", labelEn: "Italy", labelAr: "إيطاليا" },
  { value: "Oman", labelEn: "Oman", labelAr: "عُمان" },
  { value: "United Arab Emirates", labelEn: "United Arab Emirates", labelAr: "الإمارات العربية المتحدة" },
  { value: "Germany", labelEn: "Germany", labelAr: "ألمانيا" },
  { value: "Jordan", labelEn: "Jordan", labelAr: "الأردن" },
];

export const WARRANTY_OPTIONS: SelectOption[] = [
  { value: "None", labelEn: "None", labelAr: "لا يوجد" },
  { value: "1 Year", labelEn: "1 Year", labelAr: "سنة واحدة" },
  { value: "2 Years", labelEn: "2 Years", labelAr: "سنتان" },
  { value: "5 Years", labelEn: "5 Years", labelAr: "5 سنوات" },
  { value: "International Maison Warranty", labelEn: "International Maison Warranty", labelAr: "ضمان الدار الدولي" },
];

export const FRAGRANCE_TYPE_OPTIONS: SelectOption[] = [
  { value: "Extrait de Parfum", labelEn: "Extrait de Parfum", labelAr: "إكستريت دو بارفان" },
  { value: "Eau de Parfum", labelEn: "Eau de Parfum (EDP)", labelAr: "أو دو بارفان" },
  { value: "Eau de Toilette", labelEn: "Eau de Toilette (EDT)", labelAr: "أو دو تواليت" },
  { value: "Parfum", labelEn: "Parfum", labelAr: "بارفان" },
  { value: "Oud Oil", labelEn: "Oud Oil / Attar", labelAr: "دهن عود" },
];

export const VOLUME_OPTIONS: SelectOption[] = [
  { value: "30 ml", labelEn: "30 ml", labelAr: "30 مل" },
  { value: "50 ml", labelEn: "50 ml", labelAr: "50 مل" },
  { value: "75 ml", labelEn: "75 ml", labelAr: "75 مل" },
  { value: "100 ml", labelEn: "100 ml", labelAr: "100 مل" },
  { value: "125 ml", labelEn: "125 ml", labelAr: "125 مل" },
  { value: "200 ml", labelEn: "200 ml", labelAr: "200 مل" },
];

export const LONGEVITY_OPTIONS: SelectOption[] = [
  { value: "Up to 6 Hours", labelEn: "Up to 6 Hours", labelAr: "حتى 6 ساعات" },
  { value: "Up to 8 Hours", labelEn: "Up to 8 Hours", labelAr: "حتى 8 ساعات" },
  { value: "Up to 12 Hours", labelEn: "Up to 12 Hours", labelAr: "حتى 12 ساعة" },
  { value: "24+ Hours", labelEn: "24+ Hours", labelAr: "24+ ساعة" },
];

export const PERFUME_TOP_NOTES = [
  "Bergamot",
  "Saffron",
  "Cardamom",
  "Gourmand Geranium",
  "Pink Pepper",
  "Oud Wood",
  "Frankincense",
  "Oregano",
];

export const PERFUME_HEART_NOTES = [
  "Damascus Rose",
  "Leather-Vanilla",
  "Sandalwood",
  "Myrrh",
  "Guaiac Resin",
  "Amber",
  "Iris",
  "Opoponax",
];

export const PERFUME_BASE_NOTES = [
  "Amberever",
  "Aged Taif Amber",
  "White Musk",
  "Smoked Agarwood",
  "Peru Balsam",
  "Cedarwood",
  "Tonka Bean",
  "Warm Amber",
];

export const MOVEMENT_OPTIONS: SelectOption[] = [
  { value: "Automatic Mechanical", labelEn: "Automatic Mechanical", labelAr: "أوتوماتيك ميكانيكي" },
  { value: "Co-Axial Master Chronometer", labelEn: "Co-Axial Master Chronometer", labelAr: "كرونوميتر كو-أكسيال" },
  { value: "Swiss Quartz", labelEn: "Swiss Quartz", labelAr: "كوارتز سويسري" },
  { value: "Manual Winding", labelEn: "Manual Winding", labelAr: "تعبئة يدوية" },
];

export const CASE_MATERIAL_OPTIONS: SelectOption[] = [
  { value: "Oystersteel & 18k Yellow Gold", labelEn: "Oystersteel & 18k Yellow Gold", labelAr: "أويستر ستيل وذهب أصفر عيار 18" },
  { value: "Stainless Steel", labelEn: "Stainless Steel", labelAr: "فولاذ مقاوم للصدأ" },
  { value: "Sedna Gold & Steel", labelEn: "Sedna Gold & Steel", labelAr: "ذهب سيدنا وفولاذ" },
  { value: "Titanium", labelEn: "Titanium", labelAr: "تيتانيوم" },
  { value: "18k Rose Gold", labelEn: "18k Rose Gold", labelAr: "ذهب وردي عيار 18" },
  { value: "Ceramic", labelEn: "Ceramic", labelAr: "سيراميك" },
];

export const DIAL_COLOR_OPTIONS: SelectOption[] = [
  { value: "Emerald Green", labelEn: "Emerald Green", labelAr: "أخضر زمردي" },
  { value: "Ocean Blue", labelEn: "Ocean Blue", labelAr: "أزرق محيطي" },
  { value: "Obsidian Black", labelEn: "Obsidian Black", labelAr: "أسود داكن" },
  { value: "Champagne Gold", labelEn: "Champagne Gold", labelAr: "ذهبي شامبين" },
  { value: "Ivory White", labelEn: "Ivory White", labelAr: "أبيض عاجي" },
  { value: "Silver", labelEn: "Silver", labelAr: "فضي" },
];

export const CASE_SIZE_OPTIONS: SelectOption[] = [
  { value: "36 mm", labelEn: "36 mm", labelAr: "36 ملم" },
  { value: "38 mm", labelEn: "38 mm", labelAr: "38 ملم" },
  { value: "40 mm", labelEn: "40 mm", labelAr: "40 ملم" },
  { value: "41 mm", labelEn: "41 mm", labelAr: "41 ملم" },
  { value: "42 mm", labelEn: "42 mm", labelAr: "42 ملم" },
  { value: "44 mm", labelEn: "44 mm", labelAr: "44 ملم" },
];

export const WATER_RESISTANCE_OPTIONS: SelectOption[] = [
  { value: "30 M", labelEn: "30 M", labelAr: "30 متر" },
  { value: "50 M", labelEn: "50 M", labelAr: "50 متر" },
  { value: "100 M", labelEn: "100 M", labelAr: "100 متر" },
  { value: "300 M", labelEn: "300 M", labelAr: "300 متر" },
];

export const STRAP_TYPE_OPTIONS: SelectOption[] = [
  { value: "Jubilee Bracelet", labelEn: "Jubilee Bracelet", labelAr: "سوار جوبيلي" },
  { value: "Oyster Bracelet", labelEn: "Oyster Bracelet", labelAr: "سوار أويستر" },
  { value: "Steel Bracelet", labelEn: "Steel Bracelet", labelAr: "سوار فولاذي" },
  { value: "Alligator Leather", labelEn: "Alligator Leather", labelAr: "جلد تمساح فاخر" },
  { value: "Rubber Diver Strap", labelEn: "Rubber Diver Strap", labelAr: "سوار غوص مطاطي" },
];

export const WALLET_MATERIAL_OPTIONS: SelectOption[] = [
  { value: "Full-Grain European Calfskin", labelEn: "Full-Grain European Calfskin", labelAr: "جلد عجل أوروبي طبيعي" },
  { value: "Italian Calfskin", labelEn: "Italian Calfskin", labelAr: "جلد عجل إيطالي" },
  { value: "Saffiano Leather", labelEn: "Saffiano Leather", labelAr: "جلد سافيانو" },
  { value: "Exotic Grain Leather", labelEn: "Exotic Grain Leather", labelAr: "جلد فاخر محبب" },
];

export const WALLET_COLOR_OPTIONS: SelectOption[] = [
  { value: "Opal Teal / Emerald", labelEn: "Opal Teal / Emerald", labelAr: "أخضر أوبال زمردي" },
  { value: "Obsidian Black", labelEn: "Obsidian Black", labelAr: "أسود كلاسيكي" },
  { value: "Espresso Brown", labelEn: "Espresso Brown", labelAr: "بني إسبريسو" },
  { value: "Cognac Tan", labelEn: "Cognac Tan", labelAr: "بني كونياك" },
  { value: "Navy Blue", labelEn: "Navy Blue", labelAr: "أزرق كحلي" },
];

export const WALLET_CAPACITY_OPTIONS: SelectOption[] = [
  { value: "4 Card Slots", labelEn: "4 Card Slots", labelAr: "4 فتحات بطاقات" },
  { value: "6 Card Slots", labelEn: "6 Card Slots", labelAr: "6 فتحات بطاقات" },
  { value: "8 Card Slots", labelEn: "8 Card Slots", labelAr: "8 فتحات بطاقات" },
  { value: "Bifold + Bill Compartment", labelEn: "Bifold + Bill Compartment", labelAr: "طويتين مع جيب للأوراق النقدية" },
  { value: "Slim Cardholder", labelEn: "Slim Cardholder", labelAr: "حاملة بطاقات نحيفة" },
];

export const GIFT_PRESENTATION_OPTIONS: SelectOption[] = [
  { value: "Signature Opal-Teal Marble Coffret", labelEn: "Signature Opal-Teal Marble Coffret", labelAr: "صندوق أوبال الرخامي الفاخر" },
  { value: "Collector Presentation Box", labelEn: "Collector Presentation Box", labelAr: "صندوق مقتنيات فاخر" },
  { value: "Velvet Travel Case", labelEn: "Velvet Travel Case", labelAr: "حافظة سفر مخملية" },
];

export const GIFT_INCLUDES_OPTIONS: SelectOption[] = [
  { value: "Fragrance + Cardholder Set", labelEn: "Fragrance + Cardholder Set", labelAr: "طقم عطر وحاملة بطاقات" },
  { value: "Timepiece + Gift Coffret", labelEn: "Timepiece + Gift Coffret", labelAr: "ساعة مع صندوق هدايا فاخر" },
  { value: "Curated Bespoke Pair", labelEn: "Curated Bespoke Pair", labelAr: "ثنائي منتقى بعناية" },
];

export const GIFT_RIBBON_OPTIONS: SelectOption[] = [
  { value: "Included (Complimentary)", labelEn: "Included (Complimentary)", labelAr: "مشمول مجاناً" },
  { value: "Custom Handwritten Card", labelEn: "Custom Handwritten Card", labelAr: "بطاقة إهداء مكتوبة يدوياً" },
];

export function translateOption(
  options: SelectOption[],
  value: string | undefined,
  locale: Locale
): string | undefined {
  if (!value) return undefined;
  const match = options.find((opt) => opt.value === value);
  if (!match) return value;
  return locale === "ar" ? match.labelAr : match.labelEn;
}

export function getCategoryDisplayLabel(category: Category, locale: Locale): string {
  const map: Record<Category, { en: string; ar: string }> = {
    watches: { en: "Watches", ar: "الساعات" },
    perfumes: { en: "Fragrances", ar: "العطور" },
    wallets: { en: "Leather Goods", ar: "المحافظ والجلديات" },
    gifts: { en: "Gift Sets", ar: "أطقم الهدايا" },
  };
  return locale === "ar" ? map[category].ar : map[category].en;
}

export interface SpecRow {
  label: string;
  value: string;
}

export function buildSummarySpecs(
  category: Category,
  details: ProductDetails,
  locale: Locale
): SpecRow[] {
  const rows: SpecRow[] = [];
  const push = (en: string, ar: string, val?: string) => {
    if (val) rows.push({ label: locale === "ar" ? ar : en, value: val });
  };

  if (category === "perfumes") {
    push("Top Notes", "المقدمة العطرية", details.topNotes?.join(", "));
    push("Heart Notes", "قلب العطر", details.heartNotes?.join(", "));
    push("Base Notes", "قاعدة العطر", details.baseNotes?.join(", "));
    push("Volume", "الحجم", translateOption(VOLUME_OPTIONS, details.volume, locale));
  } else if (category === "watches") {
    push("Case Size", "مقاس الهيكل", translateOption(CASE_SIZE_OPTIONS, details.caseSize, locale));
    push("Water Resistance", "مقاومة الماء", translateOption(WATER_RESISTANCE_OPTIONS, details.waterResistance, locale));
    push("Movement", "الحركة", translateOption(MOVEMENT_OPTIONS, details.movement, locale));
    push("Warranty", "الضمان", translateOption(WARRANTY_OPTIONS, details.warranty, locale));
  } else if (category === "wallets") {
    push("Material", "الخامة", translateOption(WALLET_MATERIAL_OPTIONS, details.material, locale));
    push("Color", "اللون", translateOption(WALLET_COLOR_OPTIONS, details.color, locale));
    push("Capacity", "السعة", translateOption(WALLET_CAPACITY_OPTIONS, details.capacity, locale));
  } else if (category === "gifts") {
    push("Presentation", "التقديم", translateOption(GIFT_PRESENTATION_OPTIONS, details.presentation, locale));
    push("Includes", "المحتويات", translateOption(GIFT_INCLUDES_OPTIONS, details.includes, locale));
    push("Gift Card & Ribbon", "الشريط والبطاقة", translateOption(GIFT_RIBBON_OPTIONS, details.giftRibbon, locale));
  }

  return rows;
}

export function buildAllSpecRows(
  category: Category,
  brand: string,
  sku: string | null,
  formattedPrice: string,
  details: ProductDetails,
  locale: Locale
): SpecRow[] {
  const rows: SpecRow[] = [];
  const push = (en: string, ar: string, val?: string) => {
    if (val) rows.push({ label: locale === "ar" ? ar : en, value: val });
  };

  push("Price", "السعر", formattedPrice);
  push("Product Type", "نوع المنتج", getCategoryDisplayLabel(category, locale));
  push("Brand", "الماركة", brand);
  if (sku) push("SKU", "رمز المنتج", sku);
  push("Gender", "الفئة", translateOption(GENDER_OPTIONS, details.gender, locale));
  push("Origin", "بلد المنشأ", translateOption(ORIGIN_OPTIONS, details.origin, locale));
  push("Warranty", "الضمان", translateOption(WARRANTY_OPTIONS, details.warranty, locale));

  if (category === "perfumes") {
    push("Fragrance Type", "نوع العطر", translateOption(FRAGRANCE_TYPE_OPTIONS, details.fragranceType, locale));
    push("Volume", "الحجم", translateOption(VOLUME_OPTIONS, details.volume, locale));
    push("Longevity", "الثبات", translateOption(LONGEVITY_OPTIONS, details.longevity, locale));
    push("Top Notes", "المقدمة العطرية", details.topNotes?.join(", "));
    push("Heart Notes", "قلب العطر", details.heartNotes?.join(", "));
    push("Base Notes", "قاعدة العطر", details.baseNotes?.join(", "));
  } else if (category === "watches") {
    push("Movement", "آلية الحركة", translateOption(MOVEMENT_OPTIONS, details.movement, locale));
    push("Case Material", "خامة الهيكل", translateOption(CASE_MATERIAL_OPTIONS, details.caseMaterial, locale));
    push("Dial Color", "لون الميناء", translateOption(DIAL_COLOR_OPTIONS, details.dialColor, locale));
    push("Case Size", "مقاس الهيكل", translateOption(CASE_SIZE_OPTIONS, details.caseSize, locale));
    push("Water Resistance", "مقاومة الماء", translateOption(WATER_RESISTANCE_OPTIONS, details.waterResistance, locale));
    push("Strap / Bracelet", "نوع السوار", translateOption(STRAP_TYPE_OPTIONS, details.strapType, locale));
  } else if (category === "wallets") {
    push("Material", "الخامة", translateOption(WALLET_MATERIAL_OPTIONS, details.material, locale));
    push("Color", "اللون", translateOption(WALLET_COLOR_OPTIONS, details.color, locale));
    push("Capacity", "السعة", translateOption(WALLET_CAPACITY_OPTIONS, details.capacity, locale));
  } else if (category === "gifts") {
    push("Presentation", "صندوق التقديم", translateOption(GIFT_PRESENTATION_OPTIONS, details.presentation, locale));
    push("Includes", "المحتويات", translateOption(GIFT_INCLUDES_OPTIONS, details.includes, locale));
    push("Gift Ribbon & Card", "التغليف والبطاقة", translateOption(GIFT_RIBBON_OPTIONS, details.giftRibbon, locale));
  }

  return rows;
}
