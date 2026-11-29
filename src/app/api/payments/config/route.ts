import { NextResponse } from "next/server";
import { getActivePaymentGateway, isPayTabsConfigured } from "@/lib/server/payments";

export async function GET() {
  const gateway = getActivePaymentGateway();
  return NextResponse.json({
    provider: gateway.id,
    paytabsConfigured: isPayTabsConfigured(),
    currency: "JOD",
  });
}
