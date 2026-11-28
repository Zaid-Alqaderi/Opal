import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import type { LoyaltyTransaction, Order, OrderItem } from "@/types";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, orders: [], loyaltyTransactions: [] });
  }

  const db = getDb();
  const orders = db
    .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 20")
    .all(user.id) as unknown as Order[];

  for (const order of orders) {
    order.items = db
      .prepare("SELECT * FROM order_items WHERE order_id = ?")
      .all(order.id) as unknown as OrderItem[];
  }

  const loyaltyTransactions = db
    .prepare(
      "SELECT * FROM loyalty_transactions WHERE user_id = ? ORDER BY id DESC LIMIT 30"
    )
    .all(user.id) as unknown as LoyaltyTransaction[];

  return NextResponse.json({ user, orders, loyaltyTransactions });
}
