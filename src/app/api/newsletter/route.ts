import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import type { Locale, NewsletterSubscriber } from "@/types";

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const db = await getDb();
  const subscribers = await db.query<NewsletterSubscriber>(
    "SELECT id, email, locale, user_id, created_at FROM newsletter_subscribers ORDER BY id DESC"
  );
  return NextResponse.json({ subscribers });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const locale: Locale = body.locale === "ar" ? "ar" : "en";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const sessionUser = await getSessionUser();
    const db = await getDb();

    const existing = await db.queryOne<{ id: number }>(
      "SELECT id FROM newsletter_subscribers WHERE LOWER(email) = $1",
      [email]
    );

    if (existing) {
      return NextResponse.json(
        { ok: true, alreadySubscribed: true },
        { status: 200 }
      );
    }

    await db.execute(
      "INSERT INTO newsletter_subscribers (email, locale, user_id) VALUES ($1, $2, $3)",
      [email, locale, sessionUser ? sessionUser.id : null]
    );

    return NextResponse.json(
      { ok: true, alreadySubscribed: false },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Subscription failed." },
      { status: 500 }
    );
  }
}
