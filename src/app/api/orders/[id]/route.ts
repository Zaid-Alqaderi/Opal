import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb, hydrateOrderItems } from "@/lib/server/db";
import { sendOrderStatusEmail } from "@/lib/server/email";
import type { Order, OrderStatus } from "@/types";

const ALLOWED_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  const orderId = Number.parseInt(id, 10);
  if (!Number.isInteger(orderId)) {
    return NextResponse.json({ error: "Invalid order ID." }, { status: 400 });
  }

  const body = await req.json();
  const status = String(body.status ?? "").trim().toLowerCase() as OrderStatus;
  if (!ALLOWED_STATUSES.includes(status)) {
    return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
  }

  const db = await getDb();
  const existing = await db.queryOne<Order>(
    "SELECT * FROM orders WHERE id = $1",
    [orderId]
  );

  if (!existing) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  if (existing.status === "cancelled" && status !== "cancelled") {
    return NextResponse.json(
      {
        error:
          "Cancelled orders cannot be reopened after stock and loyalty points have been restored.",
      },
      { status: 400 }
    );
  }

  await db.transaction(async (tx) => {
    const cancellingNow = status === "cancelled" && existing.status !== "cancelled";

    if (cancellingNow) {
      const nextPaymentStatus =
        existing.payment_status === "paid"
          ? "refunded"
          : existing.payment_status === "failed"
            ? "failed"
            : "cancelled";

      await tx.execute(
        "UPDATE orders SET status = 'cancelled', payment_status = $1 WHERE id = $2",
        [nextPaymentStatus, orderId]
      );

      // Restore stock only if payment settlement hadn't already restored it
      const stockAlreadyRestored =
        existing.payment_status === "failed" ||
        existing.payment_status === "cancelled";

      if (!stockAlreadyRestored) {
        const items = await tx.query<{ product_id: number; quantity: number }>(
          "SELECT product_id, quantity FROM order_items WHERE order_id = $1",
          [orderId]
        );
        for (const item of items) {
          await tx.execute(
            "UPDATE products SET stock = stock + $1 WHERE id = $2",
            [item.quantity, item.product_id]
          );
        }

        if (existing.user_id && existing.points_redeemed > 0) {
          await tx.execute(
            "UPDATE users SET loyalty_points = loyalty_points + $1 WHERE id = $2",
            [existing.points_redeemed, existing.user_id]
          );
          await tx.execute(
            "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, $2, $3, $4)",
            [
              existing.user_id,
              orderId,
              existing.points_redeemed,
              `Refunded redeemed points (order ${existing.order_number} cancelled)`,
            ]
          );
        }

        if (
          existing.user_id &&
          existing.points_claimed === 1 &&
          existing.points_earned > 0
        ) {
          await tx.execute(
            `UPDATE users
             SET loyalty_points = CASE
               WHEN loyalty_points >= $1 THEN loyalty_points - $1
               ELSE 0
             END
             WHERE id = $2`,
            [existing.points_earned, existing.user_id]
          );
          await tx.execute(
            "UPDATE orders SET points_claimed = 0 WHERE id = $1",
            [orderId]
          );
          await tx.execute(
            "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, $2, $3, $4)",
            [
              existing.user_id,
              orderId,
              -existing.points_earned,
              `Reversed earned points (order ${existing.order_number} cancelled)`,
            ]
          );
        }
      }
    } else {
      const confirmingPendingCliq =
        existing.payment_method === "cliq" &&
        existing.payment_status === "awaiting_payment" &&
        (status === "confirmed" || status === "shipped" || status === "delivered");

      if (confirmingPendingCliq) {
        await tx.execute(
          `UPDATE orders
           SET status = $1, payment_status = 'paid', paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP)
           WHERE id = $2`,
          [status, orderId]
        );

        await tx.execute(
          `INSERT INTO payment_events (order_id, provider, event_type, reference, status, payload_json)
           VALUES ($1, 'cliq', 'manual_cliq_confirmed', $2, 'paid', $3)`,
          [
            orderId,
            existing.payment_reference || existing.order_number,
            JSON.stringify({ confirmedByAdminId: user.id, status }),
          ]
        );

        if (
          existing.user_id &&
          existing.points_earned > 0 &&
          existing.points_claimed === 0
        ) {
          await tx.execute(
            "UPDATE users SET loyalty_points = loyalty_points + $1 WHERE id = $2",
            [existing.points_earned, existing.user_id]
          );
          await tx.execute(
            "UPDATE orders SET points_claimed = 1 WHERE id = $1",
            [orderId]
          );
          await tx.execute(
            "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, $2, $3, $4)",
            [
              existing.user_id,
              orderId,
              existing.points_earned,
              `Earned from order ${existing.order_number}`,
            ]
          );
        }
      } else {
        await tx.execute("UPDATE orders SET status = $1 WHERE id = $2", [
          status,
          orderId,
        ]);
      }
    }
  });

  const updated = (await db.queryOne<Order>(
    "SELECT * FROM orders WHERE id = $1",
    [orderId]
  ))!;
  updated.items = hydrateOrderItems(
    await db.query("SELECT * FROM order_items WHERE order_id = $1", [orderId])
  );

  if (existing.status !== status) {
    void sendOrderStatusEmail(updated, status);
  }

  return NextResponse.json({ order: updated });
}
