import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import {
  DOLLARS_PER_REDEMPTION_UNIT,
  POINTS_PER_DOLLAR,
  POINTS_REDEMPTION_UNIT,
} from "@/constants/loyalty";
import type { Order, OrderItem, Product } from "@/types";
import { validateVisaDetails } from "@/lib/utils/validation";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  const { searchParams } = new URL(req.url);
  const orderNumber = searchParams.get("orderNumber");

  const db = getDb();

  if (user?.role === "admin") {
    const orders = db
      .prepare("SELECT * FROM orders ORDER BY id DESC")
      .all() as unknown as Order[];
    for (const o of orders) {
      o.items = db
        .prepare("SELECT * FROM order_items WHERE order_id = ?")
        .all(o.id) as unknown as OrderItem[];
    }
    return NextResponse.json({ orders });
  }

  if (orderNumber) {
    const order = db
      .prepare("SELECT * FROM orders WHERE order_number = ?")
      .get(orderNumber) as unknown as Order | undefined;
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    order.items = db
      .prepare("SELECT * FROM order_items WHERE order_id = ?")
      .all(order.id) as unknown as OrderItem[];
    return NextResponse.json({ order });
  }

  if (user) {
    const orders = db
      .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC")
      .all(user.id) as unknown as Order[];
    for (const o of orders) {
      o.items = db
        .prepare("SELECT * FROM order_items WHERE order_id = ?")
        .all(o.id) as unknown as OrderItem[];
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

    // Strict backend enforcement: Cash on Delivery is locked for gift orders
    if (isGift && paymentMethod === "cod") {
      return NextResponse.json(
        {
          error:
            "Cash on Delivery is locked for gift orders. Please complete payment with Visa.",
        },
        { status: 400 }
      );
    }

    let cardLast4: string | null = null;
    if (paymentMethod === "visa") {
      const visaCheck = validateVisaDetails({
        cardHolder: String(body.visa?.cardHolder ?? ""),
        cardNumber: String(body.visa?.cardNumber ?? ""),
        expiry: String(body.visa?.expiry ?? ""),
        cvv: String(body.visa?.cvv ?? ""),
      });
      if (!visaCheck.ok) {
        return NextResponse.json({ error: visaCheck.error }, { status: 400 });
      }
      cardLast4 = visaCheck.last4 ?? null;
    }

    const db = getDb();
    let createdOrderId = 0;
    const orderNumber = `OPL-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000
    )}`;

    db.exec("BEGIN");
    try {
      let subtotal = 0;
      const resolvedItems: {
        product: Product;
        quantity: number;
      }[] = [];

      for (const rawItem of itemsInput) {
        const pid = Number(rawItem.productId);
        const qty = Number(rawItem.quantity);
        if (!Number.isInteger(pid) || !Number.isInteger(qty) || qty <= 0) {
          throw new Error("Invalid cart item quantity.");
        }
        const product = db
          .prepare("SELECT * FROM products WHERE id = ?")
          .get(pid) as unknown as Product | undefined;
        if (!product) {
          throw new Error("A product in your bag is no longer available.");
        }
        if (product.stock < qty) {
          throw new Error(
            `Insufficient stock for ${product.brand} ${product.name_en} (${product.stock} remaining).`
          );
        }
        subtotal += product.price * qty;
        resolvedItems.push({ product, quantity: qty });
      }

      // Loyalty points redemption (only for logged-in users)
      let pointsRedeemed = 0;
      let discountAmount = 0;

      const requestedRedeem = Number(body.pointsToRedeem ?? 0);
      if (sessionUser && requestedRedeem > 0) {
        const userRow = db
          .prepare("SELECT loyalty_points FROM users WHERE id = ?")
          .get(sessionUser.id) as { loyalty_points: number } | undefined;
        const availablePts = userRow?.loyalty_points ?? 0;
        const maxDiscountDollars = subtotal * 0.5;
        const maxRedeemBySubtotal =
          Math.floor(maxDiscountDollars / DOLLARS_PER_REDEMPTION_UNIT) *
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
          (pointsRedeemed / POINTS_REDEMPTION_UNIT) * DOLLARS_PER_REDEMPTION_UNIT;
      }

      const shippingFee = 0; // Complimentary worldwide insured shipping
      const total = Math.max(0, subtotal - discountAmount + shippingFee);
      const pointsEarned = Math.floor(total * POINTS_PER_DOLLAR);
      const isGuest = sessionUser ? 0 : 1;
      const pointsClaimed = sessionUser ? 1 : 0;

      const orderRes = db
        .prepare(
          `INSERT INTO orders (
            order_number, user_id, is_guest,
            customer_name, customer_email, customer_phone,
            shipping_address, shipping_city, shipping_country,
            is_gift, recipient_name, recipient_phone, recipient_address, recipient_city, recipient_country,
            gift_message, gift_wrap,
            payment_method, card_last4,
            subtotal, discount_amount, shipping_fee, total,
            points_redeemed, points_earned, points_claimed, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')`
        )
        .run(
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
          cardLast4,
          subtotal,
          discountAmount,
          shippingFee,
          total,
          pointsRedeemed,
          pointsEarned,
          pointsClaimed
        );

      createdOrderId = Number(orderRes.lastInsertRowid);

      const insertItem = db.prepare(
        `INSERT INTO order_items (
          order_id, product_id, product_name_en, product_name_ar,
          brand, image_url, unit_price, quantity
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const decrementStock = db.prepare(
        "UPDATE products SET stock = stock - ? WHERE id = ?"
      );

      for (const { product, quantity } of resolvedItems) {
        insertItem.run(
          createdOrderId,
          product.id,
          product.name_en,
          product.name_ar,
          product.brand,
          product.image_url,
          product.price,
          quantity
        );
        decrementStock.run(quantity, product.id);
      }

      if (sessionUser) {
        if (pointsRedeemed > 0) {
          db.prepare(
            "UPDATE users SET loyalty_points = loyalty_points - ? WHERE id = ?"
          ).run(pointsRedeemed, sessionUser.id);
          db.prepare(
            "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES (?, ?, ?, ?)"
          ).run(
            sessionUser.id,
            createdOrderId,
            -pointsRedeemed,
            `Redeemed on order ${orderNumber}`
          );
        }
        if (pointsEarned > 0) {
          db.prepare(
            "UPDATE users SET loyalty_points = loyalty_points + ? WHERE id = ?"
          ).run(pointsEarned, sessionUser.id);
          db.prepare(
            "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES (?, ?, ?, ?)"
          ).run(
            sessionUser.id,
            createdOrderId,
            pointsEarned,
            `Earned from order ${orderNumber}`
          );
        }
      }

      db.exec("COMMIT");
    } catch (txErr) {
      db.exec("ROLLBACK");
      return NextResponse.json(
        { error: txErr instanceof Error ? txErr.message : "Order failed." },
        { status: 400 }
      );
    }

    const order = db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(createdOrderId) as unknown as Order;
    order.items = db
      .prepare("SELECT * FROM order_items WHERE order_id = ?")
      .all(createdOrderId) as unknown as OrderItem[];

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed." },
      { status: 500 }
    );
  }
}
