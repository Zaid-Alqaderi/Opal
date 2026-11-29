import { NextRequest, NextResponse } from "next/server";
import { WELCOME_BONUS_POINTS } from "@/constants/loyalty";
import { setSessionCookie } from "@/lib/server/auth";
import { computeTier, getDb, hashPassword } from "@/lib/server/db";
import { sendWelcomeEmail } from "@/lib/server/email";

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
        {
          error:
            "Full name, valid email, and password (8+ characters) are required.",
        },
        { status: 400 }
      );
    }

    const db = await getDb();
    const existing = await db.queryOne<{ id: number }>(
      "SELECT id FROM users WHERE LOWER(email) = $1",
      [email]
    );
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

    await db.transaction(async (tx) => {
      const insertRes = await tx.execute(
        "INSERT INTO users (name, email, password_hash, role, loyalty_points) VALUES ($1, $2, $3, 'customer', $4) RETURNING id",
        [name, email, passwordHash, WELCOME_BONUS_POINTS]
      );

      userId = Number(insertRes.insertId);

      await tx.execute(
        "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, NULL, $2, $3)",
        [userId, WELCOME_BONUS_POINTS, "Opal Privé Welcome Gift"]
      );

      if (claimOrderNumber) {
        const guestOrder = await tx.queryOne<{
          id: number;
          points_earned: number;
          points_claimed: number;
          user_id: number | null;
          payment_status: string;
        }>(
          "SELECT id, points_earned, points_claimed, user_id, payment_status FROM orders WHERE order_number = $1",
          [claimOrderNumber]
        );

        const isSettled =
          guestOrder?.payment_status === "paid" ||
          guestOrder?.payment_status === "cod_pending";

        if (
          guestOrder &&
          guestOrder.user_id === null &&
          guestOrder.points_claimed === 0 &&
          isSettled
        ) {
          claimedOrderPts = guestOrder.points_earned;
          totalPoints += claimedOrderPts;
          await tx.execute(
            "UPDATE orders SET user_id = $1, is_guest = 0, points_claimed = 1 WHERE id = $2",
            [userId, guestOrder.id]
          );
          await tx.execute(
            "UPDATE users SET loyalty_points = $1 WHERE id = $2",
            [totalPoints, userId]
          );
          if (claimedOrderPts > 0) {
            await tx.execute(
              "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, $2, $3, $4)",
              [
                userId,
                guestOrder.id,
                claimedOrderPts,
                `Claimed points from order ${claimOrderNumber}`,
              ]
            );
          }
        }
      }
    });

    await setSessionCookie(userId, "customer");
    void sendWelcomeEmail({
      to: email,
      name,
      welcomePoints: WELCOME_BONUS_POINTS,
    });

    const userRow = (await db.queryOne<{
      id: number;
      name: string;
      email: string;
      role: "customer" | "admin";
      loyalty_points: number;
      created_at: string;
    }>(
      "SELECT id, name, email, role, loyalty_points, created_at FROM users WHERE id = $1",
      [userId]
    ))!;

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
