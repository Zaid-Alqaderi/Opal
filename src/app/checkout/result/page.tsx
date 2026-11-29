import React from "react";
import { CheckoutResultClient } from "@/components/checkout/CheckoutResultClient";
import { toPlain } from "@/lib/server/db";
import { getOrderWithItemsByNumber } from "@/lib/server/payments";
import type { Order } from "@/types";

export const dynamic = "force-dynamic";

export default async function CheckoutResultPage({
  searchParams,
}: {
  searchParams: Promise<{ orderNumber?: string }>;
}) {
  const { orderNumber = "" } = await searchParams;
  const order = orderNumber ? await getOrderWithItemsByNumber(orderNumber) : null;

  return (
    <CheckoutResultClient
      initialOrder={order ? toPlain<Order>(order) : null}
    />
  );
}
