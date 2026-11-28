"use client";

import React from "react";

interface OpalLogoProps {
  variant?: "dark" | "light";
  showCrest?: boolean;
  compact?: boolean;
}

export function OpalLogo({
  variant = "dark",
  showCrest = false,
  compact = false,
}: OpalLogoProps) {
  const gold = "#B39252";
  const brightGold = "#D4AF37";
  const primaryColor = variant === "light" ? brightGold : "#9C7B3E";
  const textColor = variant === "light" ? "#F7F5EF" : "#1F1F1F";

  return (
    <span className="inline-flex items-center gap-3 select-none">
      {showCrest && (
        <span
          className="opal-marble-bg inline-flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-sm"
          style={{ borderColor: brightGold }}
          aria-hidden="true"
        >
          <span
            className="text-xl leading-none font-bold"
            style={{
              color: brightGold,
              fontFamily: "var(--font-ar-serif), serif",
            }}
          >
            أ
          </span>
        </span>
      )}
      <span className="flex flex-col items-center leading-none">
        <span
          className={compact ? "text-xl font-bold tracking-normal" : "text-2xl font-bold tracking-normal"}
          style={{
            color: variant === "light" ? brightGold : gold,
            fontFamily: "var(--font-ar-serif), serif",
            lineHeight: 0.95,
          }}
        >
          أوبال
        </span>
        <span
          className={
            compact
              ? "mt-0.5 text-[11px] font-semibold tracking-[0.38em] uppercase"
              : "mt-1 text-xs font-semibold tracking-[0.42em] uppercase"
          }
          style={{
            color: variant === "light" ? brightGold : primaryColor,
            fontFamily: "var(--font-serif), serif",
          }}
        >
          OPAL
        </span>
        {!compact && (
          <span
            className="sr-only"
            style={{ color: textColor }}
          >
            Opal Luxury Store
          </span>
        )}
      </span>
    </span>
  );
}
