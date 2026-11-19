import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { hmac } from "@/lib/auth/crypto";
import { listSessions } from "@/lib/auth/session";

/**
 * Data for the Security screen. Session ids are SHA-256 hashes of the cookie
 * tokens; they never leave the server. The browser only sees an opaque,
 * keyed reference per session, which the revoke action maps back to one of
 * the signed-in user's own sessions.
 */

export function sessionRef(sessionId: string): string {
  return hmac(`session-ref:${sessionId}`).slice(0, 32);
}

const BROWSERS: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\/|Chromium\//, "Chrome"],
  [/Version\/[\d.]+.*Safari\//, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/CrOS/, "ChromeOS"],
  [/Windows NT/, "Windows"],
  [/Macintosh|Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
];

/** "Chrome on Windows"-style description from a user-agent string. */
export function describeUserAgent(ua: string | null | undefined): string {
  if (!ua) return "Unknown device";
  const browser = BROWSERS.find(([re]) => re.test(ua))?.[1];
  const os = SYSTEMS.find(([re]) => re.test(ua))?.[1];
  if (browser && os) return `${browser} on ${os}`;
  if (browser) return browser;
  if (os) return `Browser on ${os}`;
  return "Unknown device";
}

export type SessionView = {
  ref: string;
  device: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  current: boolean;
};

export type AttemptView = { id: string; success: boolean; createdAt: string };

export async function loadSecurityOverview(user: { id: string; email: string }, currentSessionId: string) {
  const [sessions, attempts] = await Promise.all([
    listSessions(user.id),
    db()
      .select({
        id: schema.loginAttempts.id,
        success: schema.loginAttempts.success,
        createdAt: schema.loginAttempts.createdAt,
      })
      .from(schema.loginAttempts)
      .where(eq(schema.loginAttempts.identifier, user.email))
      .orderBy(desc(schema.loginAttempts.createdAt))
      .limit(20),
  ]);

  const sessionViews: SessionView[] = sessions
    .map((s) => ({
      ref: sessionRef(s.id),
      device: describeUserAgent(s.userAgent),
      createdAt: s.createdAt.toISOString(),
      lastSeenAt: s.lastSeenAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      current: s.id === currentSessionId,
    }))
    .sort((a, b) => Number(b.current) - Number(a.current) || b.lastSeenAt.localeCompare(a.lastSeenAt));

  const attemptViews: AttemptView[] = attempts.map((a) => ({
    id: a.id,
    success: a.success,
    createdAt: a.createdAt.toISOString(),
  }));

  return { sessions: sessionViews, attempts: attemptViews };
}
