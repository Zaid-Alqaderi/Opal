import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SandboxPaymentClient } from "@/components/checkout/SandboxPaymentClient";
import { BrandLogo } from "@/components/common/BrandLogo";
import {
  getOrderWithItemsByNumber,
  verifySandboxToken,
} from "@/lib/server/payments";
import { toPlain } from "@/lib/server/db";
import type { Order } from "@/types";

export const dynamic = "force-dynamic";

export default async function SandboxPaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ orderNumber?: string; ref?: string; token?: string }>;
}) {
  const { orderNumber = "", ref = "", token = "" } = await searchParams;

  const validToken = verifySandboxToken(orderNumber, ref, token);
  const order = orderNumber ? await getOrderWithItemsByNumber(orderNumber) : null;

  if (!validToken || !order) {
    return (
      <div className="min-h-dvh ivory-marble-bg flex flex-col items-center justify-center px-6 text-center space-y-5">
        <BrandLogo surface="light" size="xl" priority />
        <h1 className="font-serif-luxury text-3xl font-semibold text-[#1F1F1F]">
          Invalid Payment Session
        </h1>
        <p className="max-w-md text-sm text-[#5C5A55]">
          This sandbox payment session is invalid or has expired.
        </p>
        <Link
          href="/"
          className="bg-[#08414A] px-6 py-3 text-xs font-semibold tracking-[0.18em] text-[#F7F5EF] uppercase hover:bg-[#0E5B63]"
        >
          Return to Opal
        </Link>
      </div>
    );
  }

  if (order.payment_status === "paid") {
    redirect(`/checkout/result?orderNumber=${encodeURIComponent(order.order_number)}`);
  }

  return (
    <SandboxPaymentClient
      order={toPlain<Order>(order)}
      reference={ref}
      token={token}
    />
  );
}
