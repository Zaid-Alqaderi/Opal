import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/server/auth";
import { computeTier, getDb, verifyPassword } from "@/lib/server/db";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const row = db
      .prepare(
        "SELECT id, name, email, password_hash, role, loyalty_points, created_at FROM users WHERE LOWER(email) = ?"
      )
      .get(email) as
      | {
          id: number;
          name: string;
          email: string;
          password_hash: string;
          role: "customer" | "admin";
          loyalty_points: number;
          created_at: string;
        }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await setSessionCookie(row.id, row.role);

    return NextResponse.json({
      user: {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        loyalty_points: row.loyalty_points,
        tier: computeTier(row.loyalty_points),
        created_at: row.created_at,
      },
    });
  } catch {
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
