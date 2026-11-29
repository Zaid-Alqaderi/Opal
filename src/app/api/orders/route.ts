import { NextRequest, NextResponse } from "next/server";
import {
  JD_PER_REDEMPTION_UNIT,
  POINTS_PER_JD,
  POINTS_REDEMPTION_UNIT,
} from "@/constants/loyalty";
import { getSessionUser } from "@/lib/server/auth";
import { getDb, hydrateOrderItems, hydrateProduct } from "@/lib/server/db";
import { sendOrderConfirmationEmail } from "@/lib/server/email";
import {
  getActivePaymentGateway,
  getOrderWithItemsByNumber,
  markOrderFailedOrCancelled,
} from "@/lib/server/payments";
import type { Locale, Order, Product } from "@/types";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  const { searchParams } = new URL(req.url);
  const orderNumber = searchParams.get("orderNumber");

  const db = await getDb();

  if (user?.role === "admin") {
    const orders = await db.query<Order>(
      "SELECT * FROM orders ORDER BY id DESC"
    );
    for (const o of orders) {
      o.items = hydrateOrderItems(
        await db.query("SELECT * FROM order_items WHERE order_id = $1", [o.id])
      );
    }
    return NextResponse.json({ orders });
  }

  if (orderNumber) {
    const order = await getOrderWithItemsByNumber(orderNumber);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    return NextResponse.json({ order });
  }

  if (user) {
    const orders = await db.query<Order>(
      "SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC",
      [user.id]
    );
    for (const o of orders) {
      o.items = hydrateOrderItems(
        await db.query("SELECT * FROM order_items WHERE order_id = $1", [o.id])
      );
    }
    return NextResponse.json({ orders });
  }

  return NextResponse.json({ orders: [] });
}

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    const body = await req.json();

    const itemsInput = Array.isArray(body.items) ? body.items : [];
    if (itemsInput.length === 0) {
      return NextResponse.json(
        { error: "Your shopping bag is empty." },
        { status: 400 }
      );
    }

    const customerName = String(body.customerName ?? "").trim();
    const customerEmail = String(body.customerEmail ?? "").trim().toLowerCase();
    const customerPhone = String(body.customerPhone ?? "").trim();
    const shippingAddress = String(body.shippingAddress ?? "").trim();
    const shippingCity = String(body.shippingCity ?? "").trim();
    const shippingCountry = String(body.shippingCountry ?? "").trim();
    const locale: Locale = body.locale === "ar" ? "ar" : "en";

    if (
      !customerName ||
      !customerEmail ||
      !customerPhone ||
      !shippingAddress ||
      !shippingCity ||
      !shippingCountry
    ) {
      return NextResponse.json(
        { error: "Please complete all required buyer and delivery fields." },
        { status: 400 }
      );
    }

    const isGift = Boolean(body.isGift);
    const recipientName = isGift ? String(body.recipientName ?? "").trim() : null;
    const recipientPhone = isGift ? String(body.recipientPhone ?? "").trim() : null;
    const recipientAddress = isGift ? String(body.recipientAddress ?? "").trim() : null;
    const recipientCity = isGift ? String(body.recipientCity ?? "").trim() : null;
    const recipientCountry = isGift ? String(body.recipientCountry ?? "").trim() : null;
    const giftMessage = isGift ? String(body.giftMessage ?? "").trim() : null;
    const giftWrap = isGift ? (body.giftWrap === false ? 0 : 1) : 0;

    if (
      isGift &&
      (!recipientName ||
        !recipientPhone ||
        !recipientAddress ||
        !recipientCity ||
        !recipientCountry)
    ) {
      return NextResponse.json(
        { error: "Please provide complete recipient delivery details for your gift." },
        { status: 400 }
      );
    }

    const paymentMethod = String(body.paymentMethod ?? "").trim().toLowerCase();
    if (paymentMethod !== "visa" && paymentMethod !== "cod") {
      return NextResponse.json(
        { error: "Opal only accepts Visa Card or Cash on Delivery." },
        { status: 400 }
      );
    }

    if (isGift && paymentMethod === "cod") {
      return NextResponse.json(
        {
          error:
            "Cash on Delivery is locked for gift orders. Please complete payment with Visa.",
        },
        { status: 400 }
      );
    }

    const gateway = paymentMethod === "visa" ? getActivePaymentGateway() : null;
    const paymentProvider = gateway ? gateway.id : "cod";
    const initialPaymentStatus =
      paymentMethod === "visa" ? "awaiting_payment" : "cod_pending";
    const initialOrderStatus =
      paymentMethod === "visa" ? "pending" : "confirmed";

    const db = await getDb();
    let createdOrderId = 0;
    const orderNumber = `OPL-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000
    )}`;

    try {
      await db.transaction(async (tx) => {
        let subtotal = 0;
        const resolvedItems: {
          product: Product;
          quantity: number;
          unitPrice: number;
          selectedOptions: Record<string, string>;
        }[] = [];

        for (const rawItem of itemsInput) {
          const pid = Number(rawItem.productId);
          const qty = Number(rawItem.quantity);
          if (!Number.isInteger(pid) || !Number.isInteger(qty) || qty <= 0) {
            throw new Error("Invalid cart item quantity.");
          }
          const productRow = await tx.queryOne<Record<string, unknown>>(
            "SELECT * FROM products WHERE id = $1",
            [pid]
          );
          if (!productRow) {
            throw new Error("A product in your bag is no longer available.");
          }
          const product = hydrateProduct(productRow);

          if (product.stock < qty) {
            throw new Error(
              `Insufficient stock for ${product.brand} ${product.name_en} (${product.stock} remaining).`
            );
          }

          // Server-side variant validation & price_delta calculation
          const rawOpts =
            rawItem.selectedOptions &&
            typeof rawItem.selectedOptions === "object"
              ? (rawItem.selectedOptions as Record<string, unknown>)
              : {};
          const selectedOptions: Record<string, string> = {};
          let delta = 0;

          for (const group of product.variations) {
            const chosenVal =
              rawOpts[group.id] !== undefined
                ? String(rawOpts[group.id])
                : group.options[0]?.value;
            const matchedOpt = group.options.find((o) => o.value === chosenVal);
            if (!matchedOpt) {
              throw new Error(
                `Invalid option selected for ${product.name_en} (${group.name}).`
              );
            }
            if (matchedOpt.stock !== undefined && matchedOpt.stock < qty) {
              throw new Error(
                `Insufficient stock for ${product.name_en} (${matchedOpt.label}).`
              );
            }
            selectedOptions[group.id] = matchedOpt.value;
            if (matchedOpt.price_delta) delta += matchedOpt.price_delta;
          }

          const unitPrice = Math.max(0, Number(product.price) + delta);
          subtotal += unitPrice * qty;
          resolvedItems.push({
            product,
            quantity: qty,
            unitPrice,
            selectedOptions,
          });
        }

        let pointsRedeemed = 0;
        let discountAmount = 0;

        const requestedRedeem = Number(body.pointsToRedeem ?? 0);
        if (sessionUser && requestedRedeem > 0) {
          const userRow = await tx.queryOne<{ loyalty_points: number }>(
            "SELECT loyalty_points FROM users WHERE id = $1",
            [sessionUser.id]
          );
          const availablePts = Number(userRow?.loyalty_points ?? 0);
          const maxDiscountJd = subtotal * 0.5;
          const maxRedeemBySubtotal =
            Math.floor(maxDiscountJd / JD_PER_REDEMPTION_UNIT) *
            POINTS_REDEMPTION_UNIT;
          const maxRedeemByBalance =
            Math.floor(availablePts / POINTS_REDEMPTION_UNIT) *
            POINTS_REDEMPTION_UNIT;
          const safeCap = Math.min(maxRedeemBySubtotal, maxRedeemByBalance);

          const normalizedRedeem =
            Math.floor(requestedRedeem / POINTS_REDEMPTION_UNIT) *
            POINTS_REDEMPTION_UNIT;
          pointsRedeemed = Math.min(normalizedRedeem, safeCap);
          discountAmount =
            (pointsRedeemed / POINTS_REDEMPTION_UNIT) * JD_PER_REDEMPTION_UNIT;
        }

        const shippingFee = 0; // Kept 0 until client specifies delivery rates
        const total = Math.max(0, subtotal - discountAmount + shippingFee);
        const pointsEarned = Math.floor(total * POINTS_PER_JD);
        const isGuest = sessionUser ? 0 : 1;
        const pointsClaimed = sessionUser && paymentMethod === "cod" ? 1 : 0;

        const orderRes = await tx.execute(
          `INSERT INTO orders (
            order_number, user_id, is_guest,
            customer_name, customer_email, customer_phone,
            shipping_address, shipping_city, shipping_country,
            is_gift, recipient_name, recipient_phone, recipient_address, recipient_city, recipient_country,
            gift_message, gift_wrap,
            payment_method, payment_provider, payment_status, card_last4,
            subtotal, discount_amount, shipping_fee, total,
            points_redeemed, points_earned, points_claimed, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29) RETURNING id`,
          [
            orderNumber,
            sessionUser ? sessionUser.id : null,
            isGuest,
            customerName,
            customerEmail,
            customerPhone,
            shippingAddress,
            shippingCity,
            shippingCountry,
            isGift ? 1 : 0,
            recipientName,
            recipientPhone,
            recipientAddress,
            recipientCity,
            recipientCountry,
            giftMessage,
            giftWrap,
            paymentMethod,
            paymentProvider,
            initialPaymentStatus,
            null,
            subtotal,
            discountAmount,
            shippingFee,
            total,
            pointsRedeemed,
            pointsEarned,
            pointsClaimed,
            initialOrderStatus,
          ]
        );

        createdOrderId = Number(orderRes.insertId);

        for (const { product, quantity, unitPrice, selectedOptions } of resolvedItems) {
          await tx.execute(
            `INSERT INTO order_items (
              order_id, product_id, product_name_en, product_name_ar,
              brand, image_url, unit_price, quantity, selected_options_json
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [
              createdOrderId,
              product.id,
              product.name_en,
              product.name_ar,
              product.brand,
              product.image_url,
              unitPrice,
              quantity,
              JSON.stringify(selectedOptions),
            ]
          );
          await tx.execute(
            "UPDATE products SET stock = stock - $1 WHERE id = $2",
            [quantity, product.id]
          );
        }

        if (sessionUser) {
          if (pointsRedeemed > 0) {
            await tx.execute(
              "UPDATE users SET loyalty_points = loyalty_points - $1 WHERE id = $2",
              [pointsRedeemed, sessionUser.id]
            );
            await tx.execute(
              "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, $2, $3, $4)",
              [
                sessionUser.id,
                createdOrderId,
                -pointsRedeemed,
                `Redeemed on order ${orderNumber}`,
              ]
            );
          }
          if (paymentMethod === "cod" && pointsEarned > 0) {
            await tx.execute(
              "UPDATE users SET loyalty_points = loyalty_points + $1 WHERE id = $2",
              [pointsEarned, sessionUser.id]
            );
            await tx.execute(
              "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, $2, $3, $4)",
              [
                sessionUser.id,
                createdOrderId,
                pointsEarned,
                `Earned from order ${orderNumber}`,
              ]
            );
          }
        }
      });
    } catch (txErr) {
      return NextResponse.json(
        { error: txErr instanceof Error ? txErr.message : "Order failed." },
        { status: 400 }
      );
    }

    const order = (await getOrderWithItemsByNumber(orderNumber))!;

    if (gateway) {
      const origin = req.nextUrl.origin;
      try {
        const session = await gateway.initiatePayment({
          order,
          locale,
          origin,
        });

        await db.execute(
          "UPDATE orders SET payment_reference = $1 WHERE id = $2",
          [session.reference, order.id]
        );

        await db.execute(
          `INSERT INTO payment_events (order_id, provider, event_type, reference, status, payload_json)
           VALUES ($1, $2, 'initiated', $3, 'awaiting_payment', $4)`,
          [
            order.id,
            session.provider,
            session.reference,
            JSON.stringify({ total: order.total, currency: "JOD" }),
          ]
        );

        const updatedOrder = (await getOrderWithItemsByNumber(orderNumber))!;
        return NextResponse.json(
          {
            order: updatedOrder,
            paymentUrl: session.paymentUrl,
            provider: session.provider,
          },
          { status: 201 }
        );
      } catch (gwErr) {
        await markOrderFailedOrCancelled({
          orderNumber,
          provider: gateway.id,
          reference: "INIT_ERROR",
          outcome: "failed",
          eventType: "initiation_error",
          rawPayload: {
            message: gwErr instanceof Error ? gwErr.message : "Gateway error",
          },
        });
        return NextResponse.json(
          {
            error:
              gwErr instanceof Error
                ? gwErr.message
                : "Could not start payment gateway session.",
          },
          { status: 502 }
        );
      }
    }

    // COD order confirmed immediately -> notify registered users
    void sendOrderConfirmationEmail(order);

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed." },
      { status: 500 }
    );
  }
}
