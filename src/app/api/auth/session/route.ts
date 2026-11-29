import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb, hydrateOrderItems } from "@/lib/server/db";
import type { LoyaltyTransaction, Order } from "@/types";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, orders: [], loyaltyTransactions: [] });
  }

  const db = await getDb();
  const orders = await db.query<Order>(
    "SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC LIMIT 20",
    [user.id]
  );

  for (const order of orders) {
    order.items = hydrateOrderItems(
      await db.query("SELECT * FROM order_items WHERE order_id = $1", [
        order.id,
      ])
    );
  }

  const loyaltyTransactions = await db.query<LoyaltyTransaction>(
    "SELECT * FROM loyalty_transactions WHERE user_id = $1 ORDER BY id DESC LIMIT 30",
    [user.id]
  );

  return NextResponse.json({ user, orders, loyaltyTransactions });
}
