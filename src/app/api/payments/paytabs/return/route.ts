import { NextRequest, NextResponse } from "next/server";
import {
  getOrderWithItemsByNumber,
  markOrderFailedOrCancelled,
  markOrderPaid,
  queryPayTabsTransaction,
} from "@/lib/server/payments";

async function handleReturn(req: NextRequest, bodyFields: Record<string, string>) {
  const { searchParams } = new URL(req.url);
  const orderNumber =
    searchParams.get("orderNumber") || bodyFields.cartId || "";
  const tranRef =
    bodyFields.tranRef ||
    searchParams.get("tranRef") ||
    (orderNumber
      ? (await getOrderWithItemsByNumber(orderNumber))?.payment_reference || ""
      : "");

  if (orderNumber && tranRef) {
    const verified = await queryPayTabsTransaction(tranRef);
    if (verified.ok) {
      const resolvedOrderNumber = verified.cartId || orderNumber;
      if (verified.paid) {
        await markOrderPaid({
          orderNumber: resolvedOrderNumber,
          provider: "paytabs",
          reference: tranRef,
          cardLast4: verified.cardLast4 ?? null,
          eventType: "paytabs_return_redirect",
          rawPayload: verified.raw ?? bodyFields,
        });
      } else {
        const outcome = verified.responseStatus === "C" ? "cancelled" : "failed";
        await markOrderFailedOrCancelled({
          orderNumber: resolvedOrderNumber,
          provider: "paytabs",
          reference: tranRef,
          outcome,
          eventType: "paytabs_return_redirect",
          rawPayload: verified.raw ?? bodyFields,
        });
      }
    }
  }

  const target = new URL(
    `/checkout/result?orderNumber=${encodeURIComponent(orderNumber)}`,
    req.url
  );
  return NextResponse.redirect(target, 303);
}

export async function GET(req: NextRequest) {
  return handleReturn(req, {});
}

export async function POST(req: NextRequest) {
  const fields: Record<string, string> = {};
  try {
    const form = await req.formData();
    for (const [k, v] of form.entries()) {
      fields[k] = String(v);
    }
  } catch {
    // ignore empty/non-form POST
  }
  return handleReturn(req, fields);
}
