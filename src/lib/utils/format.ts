import type { Locale, LoyaltyTier } from "@/types";

export function formatPrice(amount: number): string {
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(amount);
  return `${formatted} JD`;
}

export function translateTier(tier: LoyaltyTier, locale: Locale): string {
  if (locale === "en") return tier;
  if (tier === "Opal Royal") return "أوبال الملكي";
  if (tier === "Emerald") return "زمرد";
  return "لؤلؤة";
}
