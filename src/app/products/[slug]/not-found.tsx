import Link from "next/link";
import { BrandLogo } from "@/components/common/BrandLogo";

export default function ProductNotFound() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center ivory-marble-bg px-6 text-center space-y-5">
      <BrandLogo surface="light" size="xl" priority />
      <h1 className="font-serif-luxury text-3xl font-semibold text-[#1F1F1F]">
        Piece Not Found
      </h1>
      <p className="max-w-md text-sm text-[#5C5A55]">
        The requested item could not be found in the current Opal collection.
      </p>
      <Link
        href="/"
        className="bg-[#08414A] px-6 py-3 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63]"
      >
        Return to Collection
      </Link>
    </div>
  );
}
