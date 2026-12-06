"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/common/BrandLogo";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("OPAL route error:", error);
  }, [error]);

  return (
    <main className="ivory-marble-bg min-h-screen flex items-center justify-center px-6 py-16 text-[#13222b]">
      <div className="max-w-lg w-full bg-white/95 border border-[#b09a68]/30 rounded-2xl shadow-lg p-8 md:p-10 text-center space-y-5">
        <div className="flex justify-center">
          <BrandLogo surface="light" size="lg" />
        </div>
        <h1 className="text-2xl md:text-3xl font-serif font-semibold text-[#13222b]">
          Something went wrong
        </h1>
        <p className="text-sm text-[#4a5560] leading-relaxed">
          An unexpected error interrupted this page. You can retry loading it or
          return to the OPAL storefront.
        </p>
        {error.digest && (
          <p className="text-xs text-[#6b7280] font-mono">
            Reference: {error.digest}
          </p>
        )}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={reset}
            className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-[#13222b] text-white text-sm font-medium hover:bg-[#1e3440] transition-colors cursor-pointer"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto px-6 py-2.5 rounded-lg border border-[#b09a68]/50 text-[#13222b] text-sm font-medium hover:bg-[#f6f3eb] transition-colors"
          >
            Back to Storefront
          </Link>
        </div>
      </div>
    </main>
  );
}
