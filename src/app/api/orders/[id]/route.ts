import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

const ALLOWED_STATUSES = [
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
  const status = String(body.status ?? "").trim().toLowerCase();
  if (!ALLOWED_STATUSES.includes(status)) {
    return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
  }

  const db = getDb();
  const res = db
    .prepare("UPDATE orders SET status = ? WHERE id = ?")
    .run(status, orderId);

  if (res.changes === 0) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const updated = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  return NextResponse.json({ order: updated });
}
