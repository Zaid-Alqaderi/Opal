import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/server/auth";
import { computeTier, getDb, hashPassword } from "@/lib/server/db";
import { WELCOME_BONUS_POINTS } from "@/constants/loyalty";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const claimOrderNumber = body.claimOrderNumber
      ? String(body.claimOrderNumber).trim()
      : null;

    if (!name || !email || password.length < 8) {
      return NextResponse.json(
        { error: "Full name, valid email, and password (8+ characters) are required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM users WHERE LOWER(email) = ?")
      .get(email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);
    let userId = 0;
    let totalPoints = WELCOME_BONUS_POINTS;
    let claimedOrderPts = 0;

    db.exec("BEGIN");
    try {
      const insertRes = db
        .prepare(
          "INSERT INTO users (name, email, password_hash, role, loyalty_points) VALUES (?, ?, ?, 'customer', ?)"
        )
        .run(name, email, passwordHash, WELCOME_BONUS_POINTS);

      userId = Number(insertRes.lastInsertRowid);

      db.prepare(
        "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES (?, NULL, ?, ?)"
      ).run(userId, WELCOME_BONUS_POINTS, "Opal Privé Welcome Gift");

      if (claimOrderNumber) {
        const guestOrder = db
          .prepare(
            "SELECT id, points_earned, points_claimed, user_id FROM orders WHERE order_number = ?"
          )
          .get(claimOrderNumber) as
          | {
              id: number;
              points_earned: number;
              points_claimed: number;
              user_id: number | null;
            }
          | undefined;

        if (guestOrder && guestOrder.user_id === null && guestOrder.points_claimed === 0) {
          claimedOrderPts = guestOrder.points_earned;
          totalPoints += claimedOrderPts;
          db.prepare(
            "UPDATE orders SET user_id = ?, is_guest = 0, points_claimed = 1 WHERE id = ?"
          ).run(userId, guestOrder.id);
          db.prepare("UPDATE users SET loyalty_points = ? WHERE id = ?").run(
            totalPoints,
            userId
          );
          if (claimedOrderPts > 0) {
            db.prepare(
              "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES (?, ?, ?, ?)"
            ).run(
              userId,
              guestOrder.id,
              claimedOrderPts,
              `Claimed points from order ${claimOrderNumber}`
            );
          }
        }
      }

      db.exec("COMMIT");
    } catch (txErr) {
      db.exec("ROLLBACK");
      throw txErr;
    }

    await setSessionCookie(userId, "customer");

    const userRow = db
      .prepare(
        "SELECT id, name, email, role, loyalty_points, created_at FROM users WHERE id = ?"
      )
      .get(userId) as {
      id: number;
      name: string;
      email: string;
      role: "customer" | "admin";
      loyalty_points: number;
      created_at: string;
    };

    return NextResponse.json(
      {
        user: {
          ...userRow,
          tier: computeTier(userRow.loyalty_points),
        },
        claimedOrderPts,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed." },
      { status: 500 }
    );
  }
}
