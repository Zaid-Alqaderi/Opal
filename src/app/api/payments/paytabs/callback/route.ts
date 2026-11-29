import { NextRequest, NextResponse } from "next/server";
import {
  getPayTabsConfig,
  markOrderFailedOrCancelled,
  markOrderPaid,
  queryPayTabsTransaction,
  verifyPayTabsWebhookSignature,
} from "@/lib/server/payments";

export async function POST(req: NextRequest) {
  const cfg = getPayTabsConfig();
  if (!cfg.serverKey) {
    return NextResponse.json(
      { error: "PayTabs server key is not configured." },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get("signature");

  if (!verifyPayTabsWebhookSignature(rawBody, signature, cfg.serverKey)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const tranRef = String(payload.tran_ref ?? "");
  const cartId = String(payload.cart_id ?? "");
  if (!tranRef || !cartId) {
    return NextResponse.json(
      { error: "Missing tran_ref or cart_id." },
      { status: 400 }
    );
  }

  // Server-to-server verification against PayTabs Jordan /payment/query
  const verified = await queryPayTabsTransaction(tranRef);
  if (!verified.ok) {
    return NextResponse.json(
      { error: "Failed to verify PayTabs transaction." },
      { status: 502 }
    );
  }

  const orderNumber = verified.cartId || cartId;

  if (verified.paid) {
    await markOrderPaid({
      orderNumber,
      provider: "paytabs",
      reference: tranRef,
      cardLast4: verified.cardLast4 ?? null,
      eventType: "paytabs_ipn_callback",
      rawPayload: verified.raw ?? payload,
    });
  } else {
    const outcome = verified.responseStatus === "C" ? "cancelled" : "failed";
    await markOrderFailedOrCancelled({
      orderNumber,
      provider: "paytabs",
      reference: tranRef,
      outcome,
      eventType: "paytabs_ipn_callback",
      rawPayload: verified.raw ?? payload,
    });
  }

  return NextResponse.json({ received: true });
}
