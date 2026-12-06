"use client";

import React from "react";
import { BrandLogo } from "./BrandLogo";

interface OpalLogoProps {
  variant?: "dark" | "light";
  showCrest?: boolean;
  compact?: boolean;
  priority?: boolean;
}

export function OpalLogo({
  variant = "dark",
  showCrest = false,
  compact = false,
  priority = false,
}: OpalLogoProps) {
  return (
    <BrandLogo
      surface={variant === "light" ? "dark" : "light"}
      size={compact ? "sm" : showCrest ? "xl" : "md"}
      showWordmark={compact || !showCrest}
      priority={priority}
    />
  );
}
