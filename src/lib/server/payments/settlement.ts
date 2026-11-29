import { getDb, hydrateOrderItems } from "@/lib/server/db";
import { sendOrderConfirmationEmail } from "@/lib/server/email";
import type { Order, PaymentProvider } from "@/types";

export async function getOrderWithItemsByNumber(
  orderNumber: string
): Promise<Order | null> {
  const db = await getDb();
  const order = await db.queryOne<Order>(
    "SELECT * FROM orders WHERE order_number = $1",
    [orderNumber]
  );
  if (!order) return null;
  const itemRows = await db.query<Record<string, unknown>>(
    "SELECT * FROM order_items WHERE order_id = $1",
    [order.id]
  );
  order.items = hydrateOrderItems(itemRows);
  return order;
}

export async function markOrderPaid(params: {
  orderNumber: string;
  provider: PaymentProvider;
  reference: string;
  cardLast4?: string | null;
  eventType: string;
  rawPayload?: unknown;
}): Promise<Order | null> {
  const db = await getDb();
  const order = await db.queryOne<Order>(
    "SELECT * FROM orders WHERE order_number = $1",
    [params.orderNumber]
  );

  if (!order) return null;

  let transitionedToPaid = false;

  await db.transaction(async (tx) => {
    await tx.execute(
      `INSERT INTO payment_events (order_id, provider, event_type, reference, status, payload_json)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        order.id,
        params.provider,
        params.eventType,
        params.reference,
        "paid",
        JSON.stringify(params.rawPayload ?? {}),
      ]
    );

    if (order.payment_status !== "paid") {
      transitionedToPaid = true;
      await tx.execute(
        `UPDATE orders SET
          payment_provider = $1,
          payment_status = 'paid',
          payment_reference = $2,
          card_last4 = COALESCE($3, card_last4),
          paid_at = CURRENT_TIMESTAMP,
          status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END
         WHERE id = $4`,
        [
          params.provider,
          params.reference,
          params.cardLast4 ?? null,
          order.id,
        ]
      );

      if (order.user_id && order.points_earned > 0 && order.points_claimed === 0) {
        await tx.execute(
          "UPDATE users SET loyalty_points = loyalty_points + $1 WHERE id = $2",
          [order.points_earned, order.user_id]
        );
        await tx.execute(
          "UPDATE orders SET points_claimed = 1 WHERE id = $1",
          [order.id]
        );
        await tx.execute(
          "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, $2, $3, $4)",
          [
            order.user_id,
            order.id,
            order.points_earned,
            `Earned from order ${order.order_number}`,
          ]
        );
      }
    }
  });

  const updated = await getOrderWithItemsByNumber(params.orderNumber);
  if (updated && transitionedToPaid) {
    void sendOrderConfirmationEmail(updated);
  }
  return updated;
}

export async function markOrderFailedOrCancelled(params: {
  orderNumber: string;
  provider: PaymentProvider;
  reference: string;
  outcome: "failed" | "cancelled";
  eventType: string;
  rawPayload?: unknown;
}): Promise<Order | null> {
  const db = await getDb();
  const order = await db.queryOne<Order>(
    "SELECT * FROM orders WHERE order_number = $1",
    [params.orderNumber]
  );

  if (!order) return null;

  await db.transaction(async (tx) => {
    await tx.execute(
      `INSERT INTO payment_events (order_id, provider, event_type, reference, status, payload_json)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        order.id,
        params.provider,
        params.eventType,
        params.reference,
        params.outcome,
        JSON.stringify(params.rawPayload ?? {}),
      ]
    );

    if (order.payment_status === "awaiting_payment") {
      await tx.execute(
        `UPDATE orders SET
          payment_provider = $1,
          payment_status = $2,
          payment_reference = $3,
          status = 'cancelled'
         WHERE id = $4`,
        [params.provider, params.outcome, params.reference, order.id]
      );

      const items = await tx.query<{ product_id: number; quantity: number }>(
        "SELECT product_id, quantity FROM order_items WHERE order_id = $1",
        [order.id]
      );

      for (const item of items) {
        await tx.execute(
          "UPDATE products SET stock = stock + $1 WHERE id = $2",
          [item.quantity, item.product_id]
        );
      }

      if (order.user_id && order.points_redeemed > 0) {
        await tx.execute(
          "UPDATE users SET loyalty_points = loyalty_points + $1 WHERE id = $2",
          [order.points_redeemed, order.user_id]
        );
        await tx.execute(
          "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, $2, $3, $4)",
          [
            order.user_id,
            order.id,
            order.points_redeemed,
            `Refunded redeemed points (payment ${params.outcome} on ${order.order_number})`,
          ]
        );
      }
    }
  });

  return getOrderWithItemsByNumber(params.orderNumber);
}
