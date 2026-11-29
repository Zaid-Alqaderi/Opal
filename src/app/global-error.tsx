"use client";

import React, { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("OPAL global error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-[#f6f4ef] text-[#13222b] px-6 py-16 font-sans">
        <div className="max-w-lg w-full bg-white border border-[#b09a68]/30 rounded-2xl shadow-lg p-8 text-center space-y-5">
          <p className="text-xs uppercase tracking-[0.25em] text-[#8f7744] font-semibold">
            OPAL أوبال
          </p>
          <h1 className="text-2xl font-semibold text-[#13222b]">
            Application Error
          </h1>
          <p className="text-sm text-[#4a5560] leading-relaxed">
            A critical application error occurred. Please try reloading or
            returning to the home page.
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
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              className="w-full sm:w-auto px-6 py-2.5 rounded-lg border border-[#b09a68]/50 text-[#13222b] text-sm font-medium hover:bg-[#f6f3eb] transition-colors cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
