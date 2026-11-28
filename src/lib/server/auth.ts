import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { PublicUser } from "@/types";
import { computeTier, getDb } from "./db";

const COOKIE_NAME = "opal_session";
const SECRET =
  process.env.OPAL_SESSION_SECRET || "opal-atelier-luxury-hmac-secret-2026";

interface SessionPayload {
  uid: number;
  role: "customer" | "admin";
  exp: number;
}

function signToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", SECRET)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SECRET)
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.uid || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: number, role: "customer" | "admin") {
  const store = await cookies();
  const token = signToken({
    uid: userId,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
  });
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getSessionUser(): Promise<PublicUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;

  const db = getDb();
  const row = db
    .prepare(
      "SELECT id, name, email, role, loyalty_points, created_at FROM users WHERE id = ?"
    )
    .get(payload.uid) as
    | {
        id: number;
        name: string;
        email: string;
        role: "customer" | "admin";
        loyalty_points: number;
        created_at: string;
      }
    | undefined;

  if (!row) return null;

  return {
    ...row,
    tier: computeTier(row.loyalty_points),
  };
}
