"use client";

import React from "react";
import Image from "next/image";
import { useOptionalOpal } from "@/context/OpalContext";
import type { Locale } from "@/types";

export type BrandLogoSize = "xs" | "sm" | "md" | "lg" | "xl";
export type BrandLogoSurface = "light" | "dark";

export interface BrandLogoProps {
  /** Surface behind the logo so its non-transparent marble plaque is framed harmoniously */
  surface?: BrandLogoSurface;
  /** Fixed square plaque scale to prevent distortion and layout shift */
  size?: BrandLogoSize;
  /** Pair the logo plaque with the typographic OPAL / أوبال wordmark lockup */
  showWordmark?: boolean;
  /** Hide the paired wordmark below 360px viewports in dense mobile navbars */
  hideWordmarkOnSmallMobile?: boolean;
  /** Preload and prioritize above-the-fold header instances */
  priority?: boolean;
  /** Explicit locale override; falls back to active OpalContext locale or "en" */
  locale?: Locale;
  /** Optional custom accessible alt text override */
  alt?: string;
  /** Optional outer container className */
  className?: string;
}

const SIZE_PRESETS: Record<
  BrandLogoSize,
  {
    px: number;
    outerBox: string;
    innerRadius: string;
    arText: string;
    enText: string;
    gap: string;
  }
> = {
  xs: {
    px: 36,
    outerBox: "h-9 w-9 rounded-lg p-[1.5px]",
    innerRadius: "rounded-[6.5px]",
    arText: "text-base",
    enText: "mt-0.5 text-[9.5px] tracking-[0.32em] rtl:-me-[0.32em]",
    gap: "gap-2",
  },
  sm: {
    px: 44,
    outerBox: "h-11 w-11 rounded-lg p-[1.5px]",
    innerRadius: "rounded-[6.5px]",
    arText: "text-lg",
    enText: "mt-0.5 text-[10.5px] tracking-[0.34em] rtl:-me-[0.34em]",
    gap: "gap-2.5",
  },
  md: {
    px: 48,
    outerBox: "h-11 w-11 sm:h-12 sm:w-12 rounded-xl p-[1.5px]",
    innerRadius: "rounded-[10.5px]",
    arText: "text-lg sm:text-xl",
    enText: "mt-0.5 text-[10.5px] sm:text-[11px] tracking-[0.36em] rtl:-me-[0.36em]",
    gap: "gap-2.5 sm:gap-3",
  },
  lg: {
    px: 80,
    outerBox: "h-20 w-20 rounded-2xl p-[2px]",
    innerRadius: "rounded-[14px]",
    arText: "text-2xl",
    enText: "mt-1 text-xs tracking-[0.4em] rtl:-me-[0.4em]",
    gap: "gap-3.5",
  },
  xl: {
    px: 96,
    outerBox: "h-24 w-24 rounded-2xl p-[2px]",
    innerRadius: "rounded-[14px]",
    arText: "text-2xl",
    enText: "mt-1 text-xs tracking-[0.42em] rtl:-me-[0.42em]",
    gap: "gap-4",
  },
};

export function BrandLogo({
  surface = "light",
  size = "md",
  showWordmark = false,
  hideWordmarkOnSmallMobile = false,
  priority = false,
  locale: localeProp,
  alt,
  className = "",
}: BrandLogoProps) {
  const ctx = useOptionalOpal();
  const resolvedLocale: Locale = localeProp ?? ctx?.locale ?? "en";

  const resolvedAlt =
    alt ??
    (resolvedLocale === "ar"
      ? "أوبال OPAL — الشعار الرسمي لدار أوبال الفاخرة"
      : "OPAL — Official Luxury Maison Logo");

  const preset = SIZE_PRESETS[size];
  const isDarkSurface = surface === "dark";

  const bezelStyles = isDarkSurface
    ? "bg-gradient-to-br from-[#F0D77E] via-[#D4AF37] to-[#8C6C2E] shadow-[0_4px_14px_rgba(0,0,0,0.34)] ring-1 ring-[#D4AF37]/30"
    : "bg-gradient-to-br from-[#E2C469] via-[#C7A14A] to-[#9A7835] shadow-[0_2px_10px_rgba(8,65,74,0.10)] ring-1 ring-[#08414A]/10";

  const arWordmarkColor = isDarkSurface ? "#D4AF37" : "#9C7B3E";
  const enWordmarkColor = isDarkSurface ? "#F7F5EF" : "#08414A";

  return (
    <span
      className={`inline-flex items-center ${preset.gap} select-none ${className}`.trim()}
    >
      <span
        className={`relative inline-flex aspect-square shrink-0 items-center justify-center overflow-hidden ${preset.outerBox} ${bezelStyles}`}
      >
        <span
          className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-[#F2F6F8] ring-1 ring-inset ring-[#08414A]/12 ${preset.innerRadius}`}
        >
          <Image
            src="/images/logo.jpg"
            alt={resolvedAlt}
            width={preset.px * 2}
            height={preset.px * 2}
            sizes={`${preset.px}px`}
            priority={priority}
            className="h-full w-full object-contain select-none"
          />
        </span>
      </span>

      {showWordmark && (
        <span
          aria-hidden="true"
          className={`${
            hideWordmarkOnSmallMobile ? "hidden min-[360px]:flex" : "flex"
          } flex-col items-start leading-none`}
        >
          <span
            className={`${preset.arText} font-bold tracking-normal`}
            style={{
              color: arWordmarkColor,
              fontFamily: "var(--font-ar-serif), serif",
              lineHeight: 0.95,
            }}
          >
            أوبال
          </span>
          <span
            dir="ltr"
            className={`${preset.enText} font-semibold uppercase`}
            style={{
              color: enWordmarkColor,
              fontFamily: "var(--font-serif), serif",
            }}
          >
            OPAL
          </span>
        </span>
      )}
    </span>
  );
}
