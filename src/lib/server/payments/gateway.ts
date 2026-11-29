import type { Locale, Order } from "@/types";

export interface InitiatePaymentInput {
  order: Order;
  locale: Locale;
  origin: string;
}

export interface InitiatePaymentResult {
  provider: "paytabs" | "sandbox";
  paymentUrl: string;
  reference: string;
}

export interface PaymentGatewayAdapter {
  readonly id: "paytabs" | "sandbox";
  initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult>;
}
