import crypto from "node:crypto";
import type {
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentGatewayAdapter,
} from "./gateway";

const SANDBOX_SECRET =
  process.env.OPAL_SESSION_SECRET || "opal-atelier-luxury-hmac-secret-2026";

export function signSandboxToken(orderNumber: string, reference: string): string {
  return crypto
    .createHmac("sha256", SANDBOX_SECRET)
    .update(`${orderNumber}:${reference}`)
    .digest("hex");
}

export function verifySandboxToken(
  orderNumber: string,
  reference: string,
  token: string
): boolean {
  if (!orderNumber || !reference || !token) return false;
  const expected = signSandboxToken(orderNumber, reference);
  const tokenBuf = Buffer.from(token, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (tokenBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(tokenBuf, expBuf);
}

export const sandboxPaymentAdapter: PaymentGatewayAdapter = {
  id: "sandbox",
  async initiatePayment({
    order,
    origin,
  }: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    const reference = `SBX-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const token = signSandboxToken(order.order_number, reference);
    const base = origin.replace(/\/+$/, "");
    const paymentUrl = `${base}/checkout/sandbox?orderNumber=${encodeURIComponent(
      order.order_number
    )}&ref=${encodeURIComponent(reference)}&token=${encodeURIComponent(token)}`;

    return {
      provider: "sandbox",
      paymentUrl,
      reference,
    };
  },
};
