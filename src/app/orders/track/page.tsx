import React from "react";
import { OrderTrackClient } from "@/components/orders/OrderTrackClient";
import { getSessionUser } from "@/lib/server/auth";
import {
  getDb,
  hydrateOrderItems,
  hydrateProducts,
  toPlain,
} from "@/lib/server/db";
import type { Order, Product } from "@/types";

export const dynamic = "force-dynamic";

export default async function TrackOrdersPage() {
  const user = await getSessionUser();
  const db = await getDb();

  const productRows = await db.query(
    "SELECT * FROM products ORDER BY is_featured DESC, id ASC"
  );
  const products = toPlain<Product[]>(hydrateProducts(productRows));

  let initialOrders: Order[] = [];
  if (user) {
    const rawOrders = toPlain<Order[]>(
      await db.query(
        "SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC LIMIT 30",
        [user.id]
      )
    );
    for (const o of rawOrders) {
      o.items = toPlain(
        hydrateOrderItems(
          await db.query("SELECT * FROM order_items WHERE order_id = $1", [o.id])
        )
      );
    }
    initialOrders = rawOrders;
  }

  return (
    <OrderTrackClient products={products} initialOrders={initialOrders} />
  );
}
