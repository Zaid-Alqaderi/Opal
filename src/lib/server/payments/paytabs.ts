import crypto from "node:crypto";
import type {
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentGatewayAdapter,
} from "./gateway";

const DEFAULT_PAYTABS_BASE_URL = "https://secure-jordan.paytabs.com";

export function isPayTabsConfigured(): boolean {
  return Boolean(
    process.env.PAYTABS_PROFILE_ID?.trim() &&
      process.env.PAYTABS_SERVER_KEY?.trim()
  );
}

export function getPayTabsConfig() {
  return {
    profileId: process.env.PAYTABS_PROFILE_ID?.trim() || "",
    serverKey: process.env.PAYTABS_SERVER_KEY?.trim() || "",
    baseUrl: (
      process.env.PAYTABS_BASE_URL?.trim() || DEFAULT_PAYTABS_BASE_URL
    ).replace(/\/+$/, ""),
  };
}

/**
 * Verifies the HMAC-SHA256 `Signature` header sent by PayTabs callbacks (IPN).
 */
export function verifyPayTabsWebhookSignature(
  rawBody: string,
  receivedSignature: string | null,
  serverKey: string
): boolean {
  if (!receivedSignature || !serverKey) return false;
  const expected = crypto
    .createHmac("sha256", serverKey)
    .update(rawBody, "utf8")
    .digest("hex");

  const sigBuf = Buffer.from(receivedSignature.trim().toLowerCase(), "utf8");
  const expBuf = Buffer.from(expected.toLowerCase(), "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Queries PayTabs Jordan `/payment/query` to verify transaction truth directly with PayTabs.
 */
export async function queryPayTabsTransaction(tranRef: string): Promise<{
  ok: boolean;
  paid: boolean;
  responseStatus?: string;
  cardLast4?: string | null;
  cartId?: string;
  raw?: Record<string, unknown>;
}> {
  const cfg = getPayTabsConfig();
  if (!cfg.profileId || !cfg.serverKey || !tranRef) {
    return { ok: false, paid: false };
  }

  const res = await fetch(`${cfg.baseUrl}/payment/query`, {
    method: "POST",
    headers: {
      Authorization: cfg.serverKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      profile_id: Number(cfg.profileId) || cfg.profileId,
      tran_ref: tranRef,
    }),
  });

  if (!res.ok) {
    return { ok: false, paid: false };
  }

  const data = (await res.json()) as Record<string, unknown>;
  const paymentResult = (data.payment_result ?? {}) as Record<string, unknown>;
  const paymentInfo = (data.payment_info ?? {}) as Record<string, unknown>;
  const responseStatus = String(paymentResult.response_status ?? "");
  const cardPan = String(paymentInfo.payment_description ?? "");
  const last4Match = /(\d{4})\s*$/.exec(cardPan);

  return {
    ok: true,
    paid: responseStatus === "A",
    responseStatus,
    cardLast4: last4Match ? last4Match[1] : null,
    cartId: data.cart_id ? String(data.cart_id) : undefined,
    raw: data,
  };
}

export const paytabsJordanAdapter: PaymentGatewayAdapter = {
  id: "paytabs",
  async initiatePayment({
    order,
    locale,
    origin,
  }: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    const cfg = getPayTabsConfig();
    if (!cfg.profileId || !cfg.serverKey) {
      throw new Error(
        "PayTabs Jordan credentials (PAYTABS_PROFILE_ID / PAYTABS_SERVER_KEY) are not configured."
      );
    }

    const appOrigin = (process.env.NEXT_PUBLIC_APP_URL?.trim() || origin).replace(
      /\/+$/,
      ""
    );

    const payload = {
      profile_id: Number(cfg.profileId) || cfg.profileId,
      tran_type: "sale",
      tran_class: "ecom",
      cart_id: order.order_number,
      cart_currency: "JOD",
      cart_amount: Number(order.total.toFixed(3)),
      cart_description: `OPAL Order ${order.order_number}`,
      paypage_lang: locale === "ar" ? "ar" : "en",
      hide_shipping: true,
      callback: `${appOrigin}/api/payments/paytabs/callback`,
      return: `${appOrigin}/api/payments/paytabs/return?orderNumber=${encodeURIComponent(
        order.order_number
      )}`,
      customer_details: {
        name: order.customer_name,
        email: order.customer_email,
        phone: order.customer_phone,
        street1: order.shipping_address,
        city: order.shipping_city,
        country: "JO",
      },
    };

    const res = await fetch(`${cfg.baseUrl}/payment/request`, {
      method: "POST",
      headers: {
        Authorization: cfg.serverKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || !data.redirect_url || !data.tran_ref) {
      throw new Error(
        String(
          data.message || "PayTabs Jordan failed to create payment session."
        )
      );
    }

    return {
      provider: "paytabs",
      paymentUrl: String(data.redirect_url),
      reference: String(data.tran_ref),
    };
  },
};
