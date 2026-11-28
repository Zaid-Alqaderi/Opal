import type { Locale, LoyaltyTier } from "@/types";

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function translateTier(tier: LoyaltyTier, locale: Locale): string {
  if (locale === "en") return tier;
  if (tier === "Opal Royal") return "أوبال الملكي";
  if (tier === "Emerald") return "زمرد";
  return "لؤلؤة";
}
