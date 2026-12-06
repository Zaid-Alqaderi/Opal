import React from "react";
import { AdminClient } from "@/components/admin/AdminClient";
import { getSessionUser } from "@/lib/server/auth";
import {
  getDb,
  hydrateOrderItems,
  hydrateProducts,
  toPlain,
} from "@/lib/server/db";
import type { Order, Product } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  const db = await getDb();

  const rows = await db.query(
    "SELECT * FROM products ORDER BY is_featured DESC, id ASC"
  );
  const products = toPlain<Product[]>(hydrateProducts(rows));

  let orders: Order[] = [];
  if (user?.role === "admin") {
    const rawOrders = toPlain<Order[]>(
      await db.query("SELECT * FROM orders ORDER BY id DESC")
    );
    for (const o of rawOrders) {
      o.items = toPlain(
        hydrateOrderItems(
          await db.query("SELECT * FROM order_items WHERE order_id = $1", [o.id])
        )
      );
    }
    orders = rawOrders;
  }

  return <AdminClient initialProducts={products} initialOrders={orders} />;
}
