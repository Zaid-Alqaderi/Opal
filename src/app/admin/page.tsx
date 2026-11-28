import React from "react";
import { getSessionUser } from "@/lib/server/auth";
import { getDb, toPlain } from "@/lib/server/db";
import type { Order, OrderItem, Product } from "@/types";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  const db = getDb();

  const products = toPlain<Product[]>(
    db.prepare("SELECT * FROM products ORDER BY featured DESC, id ASC").all()
  );

  let orders: Order[] = [];
  if (user?.role === "admin") {
    const rawOrders = toPlain<Order[]>(
      db.prepare("SELECT * FROM orders ORDER BY id DESC").all()
    );
    for (const o of rawOrders) {
      o.items = toPlain<OrderItem[]>(
        db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(o.id)
      );
    }
    orders = rawOrders;
  }

  return <AdminClient initialProducts={products} initialOrders={orders} />;
}
