import { NextRequest, NextResponse } from "next/server";
import { POINTS_PER_JD } from "@/constants/loyalty";
import { getSessionUser } from "@/lib/server/auth";
import { getDb, hydrateProduct } from "@/lib/server/db";
import { sendOrderConfirmationEmail } from "@/lib/server/email";
import { getOrderWithItemsByNumber } from "@/lib/server/payments";
import type { Product } from "@/types";

export async function POST(req: NextRequest) {
  const adminUser = await getSessionUser();
  if (!adminUser || adminUser.role !== "admin") {
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();

    const itemsInput = Array.isArray(body.items) ? body.items : [];
    if (itemsInput.length === 0) {
      return NextResponse.json(
        { error: "At least one product item is required." },
        { status: 400 }
      );
    }

    const customerName = String(body.customerName ?? body.name ?? "").trim();
    const customerEmail = String(body.customerEmail ?? body.email ?? "")
      .trim()
      .toLowerCase();
    const customerPhone = String(body.customerPhone ?? body.phone ?? "").trim();
    const shippingAddress = String(
      body.shippingAddress ?? body.address ?? ""
    ).trim();
    const shippingCity =
      String(body.shippingCity ?? body.city ?? "").trim() || "Amman";
    const shippingCountry =
      String(body.shippingCountry ?? body.country ?? "").trim() || "Jordan";

    if (
      !customerName ||
      !customerEmail ||
      !customerPhone ||
      !shippingAddress
    ) {
      return NextResponse.json(
        {
          error:
            "Customer name, email, phone, and delivery address are required.",
        },
        { status: 400 }
      );
    }

    const paymentMethod = String(body.paymentMethod ?? "cliq")
      .trim()
      .toLowerCase();
    if (paymentMethod !== "cliq" && paymentMethod !== "cod") {
      return NextResponse.json(
        { error: "Manual orders support only CliQ Transfer or Cash on Delivery." },
        { status: 400 }
      );
    }

    const initialStatus = String(body.status ?? "confirmed")
      .trim()
      .toLowerCase();
    if (initialStatus !== "confirmed" && initialStatus !== "pending") {
      return NextResponse.json(
        { error: "Initial status must be 'confirmed' or 'pending'." },
        { status: 400 }
      );
    }

    const isGift = Boolean(body.isGift);
    const recipientName = isGift
      ? String(body.recipientName ?? "").trim()
      : null;
    const recipientPhone = isGift
      ? String(body.recipientPhone ?? "").trim()
      : null;
    const recipientAddress = isGift
      ? String(body.recipientAddress ?? "").trim()
      : null;
    const recipientCity = isGift
      ? String(body.recipientCity ?? "").trim() || shippingCity
      : null;
    const recipientCountry = isGift
      ? String(body.recipientCountry ?? "").trim() || shippingCountry
      : null;
    const giftMessage = isGift
      ? String(body.giftMessage ?? "").trim() || null
      : null;
    const giftWrap = isGift ? (body.giftWrap === false ? 0 : 1) : 0;

    if (isGift && paymentMethod === "cod") {
      return NextResponse.json(
        {
          error:
            "Cash on Delivery is locked for gift orders. Please use CliQ Transfer for gift orders.",
        },
        { status: 400 }
      );
    }

    if (isGift && (!recipientName || !recipientPhone || !recipientAddress)) {
      return NextResponse.json(
        {
          error:
            "Recipient name, phone, and delivery address are required for gift orders.",
        },
        { status: 400 }
      );
    }

    const shippingFee =
      body.shippingFee !== undefined && body.shippingFee !== ""
        ? Number(body.shippingFee)
        : 0;
    if (!Number.isFinite(shippingFee) || shippingFee < 0) {
      return NextResponse.json(
        { error: "Shipping fee must be a valid non-negative amount." },
        { status: 400 }
      );
    }

    const cliqReference = String(body.cliqReference ?? "").trim() || null;
    const notes = String(body.notes ?? "").trim() || null;
    const requestedUserId =
      body.userId !== undefined && body.userId !== null && body.userId !== ""
        ? Number(body.userId)
        : null;

    if (requestedUserId !== null && !Number.isInteger(requestedUserId)) {
      return NextResponse.json({ error: "Invalid userId." }, { status: 400 });
    }

    const db = await getDb();
    const orderNumber = `OPL-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000
    )}`;

    const paymentProvider = paymentMethod === "cliq" ? "cliq" : "cod";
    const paymentStatus =
      paymentMethod === "cliq"
        ? initialStatus === "confirmed"
          ? "paid"
          : "awaiting_payment"
        : "cod_pending";
    const isPaidNow = paymentStatus === "paid";

    let createdOrderId = 0;

    try {
      await db.transaction(async (tx) => {
        // Resolve existing member by explicit userId or matching email
        let linkedUserId: number | null = null;
        if (requestedUserId !== null) {
          const userRow = await tx.queryOne<{ id: number }>(
            "SELECT id FROM users WHERE id = $1",
            [requestedUserId]
          );
          if (!userRow) {
            throw new Error("Selected member account was not found.");
          }
          linkedUserId = Number(userRow.id);
        } else {
          const userByEmail = await tx.queryOne<{ id: number }>(
            "SELECT id FROM users WHERE LOWER(email) = $1",
            [customerEmail]
          );
          if (userByEmail) {
            linkedUserId = Number(userByEmail.id);
          }
        }

        let subtotal = 0;
        const requestedQtyByProduct = new Map<number, number>();
        const productCache = new Map<number, Product>();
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
            throw new Error("Invalid item quantity.");
          }

          let product = productCache.get(pid);
          if (!product) {
            const productRow = await tx.queryOne<Record<string, unknown>>(
              "SELECT * FROM products WHERE id = $1",
              [pid]
            );
            if (!productRow) {
              throw new Error(`Product #${pid} is no longer available.`);
            }
            product = hydrateProduct(productRow);
            productCache.set(pid, product);
          }

          const cumulativeQty = (requestedQtyByProduct.get(pid) ?? 0) + qty;
          if (product.stock < cumulativeQty) {
            throw new Error(
              `Insufficient stock for ${product.brand} ${product.name_en} (${product.stock} remaining).`
            );
          }
          requestedQtyByProduct.set(pid, cumulativeQty);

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

        const total = Math.max(0, subtotal + shippingFee);
        const pointsEarned = Math.floor(total * POINTS_PER_JD);
        const isGuest = linkedUserId ? 0 : 1;
        const pointsClaimed =
          linkedUserId && (isPaidNow || paymentMethod === "cod") ? 1 : 0;

        const orderRes = await tx.execute(
          `INSERT INTO orders (
            order_number, user_id, is_guest,
            customer_name, customer_email, customer_phone,
            shipping_address, shipping_city, shipping_country,
            is_gift, recipient_name, recipient_phone, recipient_address, recipient_city, recipient_country,
            gift_message, gift_wrap,
            payment_method, payment_provider, payment_status, payment_reference, paid_at, card_last4,
            subtotal, discount_amount, shipping_fee, total,
            points_redeemed, points_earned, points_claimed, status
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9,
            $10, $11, $12, $13, $14, $15, $16, $17,
            $18, $19, $20, $21, ${isPaidNow ? "CURRENT_TIMESTAMP" : "NULL"}, NULL,
            $22, 0, $23, $24, 0, $25, $26, $27
          ) RETURNING id`,
          [
            orderNumber,
            linkedUserId,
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
            paymentStatus,
            cliqReference,
            subtotal,
            shippingFee,
            total,
            pointsEarned,
            pointsClaimed,
            initialStatus,
          ]
        );

        createdOrderId = Number(orderRes.insertId);

        for (const {
          product,
          quantity,
          unitPrice,
          selectedOptions,
        } of resolvedItems) {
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

        // Audit record in payment_events
        await tx.execute(
          `INSERT INTO payment_events (
            order_id, provider, event_type, reference, status, payload_json
          ) VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            createdOrderId,
            paymentProvider,
            paymentMethod === "cliq"
              ? isPaidNow
                ? "manual_cliq_verified"
                : "manual_cliq_pending"
              : "manual_cod_order",
            cliqReference || orderNumber,
            paymentStatus,
            JSON.stringify({
              createdByAdminId: adminUser.id,
              createdByAdminEmail: adminUser.email,
              cliqReference,
              notes,
              total,
              currency: "JOD",
            }),
          ]
        );

        // Award Opal Privé loyalty points for registered members
        if (linkedUserId && pointsClaimed === 1 && pointsEarned > 0) {
          await tx.execute(
            "UPDATE users SET loyalty_points = loyalty_points + $1 WHERE id = $2",
            [pointsEarned, linkedUserId]
          );
          await tx.execute(
            "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, $2, $3, $4)",
            [
              linkedUserId,
              createdOrderId,
              pointsEarned,
              `Earned from order ${orderNumber}`,
            ]
          );
        }
      });
    } catch (txErr) {
      return NextResponse.json(
        {
          error:
            txErr instanceof Error
              ? txErr.message
              : "Could not create manual order.",
        },
        { status: 400 }
      );
    }

    const order = (await getOrderWithItemsByNumber(orderNumber))!;

    if (order.user_id) {
      void sendOrderConfirmationEmail(order);
    }

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create manual order.",
      },
      { status: 500 }
    );
  }
}
