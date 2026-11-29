import { NextRequest, NextResponse } from "next/server";
import {
  markOrderFailedOrCancelled,
  markOrderPaid,
  verifySandboxToken,
} from "@/lib/server/payments";
import { validateVisaDetails } from "@/lib/utils/validation";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orderNumber = String(body.orderNumber ?? "").trim();
    const reference = String(body.reference ?? "").trim();
    const token = String(body.token ?? "").trim();
    const outcome = String(body.outcome ?? "").trim().toLowerCase();

    if (!verifySandboxToken(orderNumber, reference, token)) {
      return NextResponse.json(
        { error: "Invalid or expired sandbox payment session." },
        { status: 403 }
      );
    }

    if (outcome !== "paid" && outcome !== "failed" && outcome !== "cancelled") {
      return NextResponse.json(
        { error: "Invalid payment outcome." },
        { status: 400 }
      );
    }

    if (outcome === "paid") {
      const visaCheck = validateVisaDetails({
        cardHolder: String(body.visa?.cardHolder ?? ""),
        cardNumber: String(body.visa?.cardNumber ?? ""),
        expiry: String(body.visa?.expiry ?? ""),
        cvv: String(body.visa?.cvv ?? ""),
      });

      if (!visaCheck.ok) {
        return NextResponse.json({ error: visaCheck.error }, { status: 400 });
      }

      const order = await markOrderPaid({
        orderNumber,
        provider: "sandbox",
        reference,
        cardLast4: visaCheck.last4 ?? null,
        eventType: "sandbox_payment_completed",
        rawPayload: { outcome: "paid", last4: visaCheck.last4 },
      });

      if (!order) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }

      return NextResponse.json({
        ok: true,
        order,
        redirectUrl: `/checkout/result?orderNumber=${encodeURIComponent(orderNumber)}`,
      });
    }

    const order = await markOrderFailedOrCancelled({
      orderNumber,
      provider: "sandbox",
      reference,
      outcome,
      eventType: `sandbox_payment_${outcome}`,
      rawPayload: { outcome },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      order,
      redirectUrl: `/checkout/result?orderNumber=${encodeURIComponent(orderNumber)}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sandbox payment failed." },
      { status: 500 }
    );
  }
}
