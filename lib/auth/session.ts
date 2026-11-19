import "server-only";
import { and, eq, gt, lt, ne } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { db, schema } from "@/db";
import { generateToken, hmac, sha256Hex } from "./crypto";

const DAY = 24 * 60 * 60 * 1000;
export const SESSION_TTL_MS = 30 * DAY;
const RENEW_THRESHOLD_MS = 15 * DAY;
const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000;

export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-bsk_session" : "bsk_session";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "owner" | "editor";
};

export type Session = {
  id: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
};

/**
 * Client IP as reported by the hosting platform. On Vercel `x-real-ip` /
 * `x-forwarded-for` are set by the edge and cannot be spoofed by clients.
 * Behind a different proxy, make sure it overwrites these headers.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-real-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

/** Network bucket for throttling: the IPv4 address, or the IPv6 /64 prefix (one subscriber's allocation). */
export function networkOf(ip: string): string {
  if (!ip.includes(":")) return ip;
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return mapped[1];
  const [head] = ip.split("%");
  const parts = head.split("::");
  const left = parts[0] ? parts[0].split(":") : [];
  const right = parts.length > 1 && parts[1] ? parts[1].split(":") : [];
  const groups = parts.length > 1 ? [...left, ...Array(8 - left.length - right.length).fill("0"), ...right] : left;
  return `${groups.slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/** Keyed hash of the client's network, safe to store. */
export async function clientNetworkHash(): Promise<string> {
  return hmac(networkOf(await clientIp()));
}

export function cookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires,
  };
}

/** Creates a session row and sets the cookie. Only call from a Server Action or Route Handler. */
export async function createSession(userId: string): Promise<void> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const h = await headers();
  await db()
    .insert(schema.sessions)
    .values({
      id: sha256Hex(token),
      userId,
      expiresAt,
      userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
      ipHash: await clientNetworkHash(),
    });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(expiresAt));
}

async function validateToken(token: string): Promise<{ session: Session; user: SessionUser } | null> {
  const sessionId = sha256Hex(token);
  const rows = await db()
    .select({
      id: schema.sessions.id,
      userId: schema.sessions.userId,
      expiresAt: schema.sessions.expiresAt,
      createdAt: schema.sessions.createdAt,
      lastSeenAt: schema.sessions.lastSeenAt,
      email: schema.users.email,
      name: schema.users.name,
      role: schema.users.role,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(eq(schema.sessions.id, sessionId))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const now = Date.now();
  if (row.expiresAt.getTime() <= now) {
    await db().delete(schema.sessions).where(eq(schema.sessions.id, sessionId));
    return null;
  }

  // Sliding expiry: extend in the database; proxy.ts refreshes the cookie lifetime.
  const updates: Partial<{ expiresAt: Date; lastSeenAt: Date }> = {};
  if (row.expiresAt.getTime() - now < RENEW_THRESHOLD_MS) updates.expiresAt = new Date(now + SESSION_TTL_MS);
  if (now - row.lastSeenAt.getTime() > LAST_SEEN_THROTTLE_MS) updates.lastSeenAt = new Date(now);
  if (Object.keys(updates).length) {
    await db().update(schema.sessions).set(updates).where(eq(schema.sessions.id, sessionId));
  }

  return {
    session: {
      id: row.id,
      userId: row.userId,
      expiresAt: updates.expiresAt ?? row.expiresAt,
      createdAt: row.createdAt,
    },
    user: { id: row.userId, email: row.email, name: row.name, role: row.role },
  };
}

/**
 * Returns the signed-in admin for this request, or null. Deduplicated per
 * request with React `cache`, so layouts, pages and actions can all call it.
 */
export const getCurrentSession = cache(async () => {
  // Session checks are inherently per-request (they read the clock and the DB).
  await connection();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  return validateToken(token);
});

export async function invalidateCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db().delete(schema.sessions).where(eq(schema.sessions.id, sha256Hex(token)));
  store.delete(SESSION_COOKIE);
}

export async function invalidateOtherSessions(userId: string, keepSessionId: string): Promise<number> {
  const deleted = await db()
    .delete(schema.sessions)
    .where(and(eq(schema.sessions.userId, userId), ne(schema.sessions.id, keepSessionId)))
    .returning({ id: schema.sessions.id });
  return deleted.length;
}

export async function invalidateSessionById(userId: string, sessionId: string): Promise<void> {
  await db()
    .delete(schema.sessions)
    .where(and(eq(schema.sessions.userId, userId), eq(schema.sessions.id, sessionId)));
}

export async function listSessions(userId: string) {
  return db()
    .select({
      id: schema.sessions.id,
      createdAt: schema.sessions.createdAt,
      lastSeenAt: schema.sessions.lastSeenAt,
      expiresAt: schema.sessions.expiresAt,
      userAgent: schema.sessions.userAgent,
    })
    .from(schema.sessions)
    .where(and(eq(schema.sessions.userId, userId), gt(schema.sessions.expiresAt, new Date())))
    .orderBy(schema.sessions.lastSeenAt);
}

export async function purgeExpiredSessions(): Promise<void> {
  await db().delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));
}
