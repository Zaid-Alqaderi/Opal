import type { PaymentGatewayAdapter } from "./gateway";
import { isPayTabsConfigured, paytabsJordanAdapter } from "./paytabs";
import { sandboxPaymentAdapter } from "./sandbox";

export function getActivePaymentGateway(): PaymentGatewayAdapter {
  const configuredMode = process.env.PAYMENT_PROVIDER?.trim().toLowerCase();
  if (configuredMode === "sandbox") {
    return sandboxPaymentAdapter;
  }
  if (configuredMode === "paytabs" || isPayTabsConfigured()) {
    return paytabsJordanAdapter;
  }
  return sandboxPaymentAdapter;
}

export * from "./gateway";
export * from "./paytabs";
export * from "./sandbox";
export * from "./settlement";
