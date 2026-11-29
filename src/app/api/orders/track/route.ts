import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb, hydrateOrderItems } from "@/lib/server/db";
import type { Order } from "@/types";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  const { searchParams } = new URL(req.url);
  const orderNumber = searchParams.get("orderNumber")?.trim().toUpperCase();
  const email = searchParams.get("email")?.trim().toLowerCase();

  const db = await getDb();

  if (orderNumber) {
    const order = await db.queryOne<Order>(
      "SELECT * FROM orders WHERE UPPER(order_number) = $1",
      [orderNumber]
    );
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const isOwner = user && order.user_id === user.id;
    const isAdmin = user?.role === "admin";
    const emailMatches =
      Boolean(email) && order.customer_email.toLowerCase() === email;

    if (!isOwner && !isAdmin && !emailMatches) {
      return NextResponse.json(
        {
          error:
            "Please enter the matching buyer email address or sign in to view this order.",
        },
        { status: 403 }
      );
    }

    order.items = hydrateOrderItems(
      await db.query("SELECT * FROM order_items WHERE order_id = $1", [
        order.id,
      ])
    );

    return NextResponse.json({ order });
  }

  if (user) {
    const orders = await db.query<Order>(
      "SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC LIMIT 30",
      [user.id]
    );
    for (const o of orders) {
      o.items = hydrateOrderItems(
        await db.query("SELECT * FROM order_items WHERE order_id = $1", [o.id])
      );
    }
    return NextResponse.json({ orders });
  }

  return NextResponse.json(
    { error: "Provide order number and email, or sign in." },
    { status: 400 }
  );
}
