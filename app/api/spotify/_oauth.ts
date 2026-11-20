import "server-only";
import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, UnauthorizedError } from "@/lib/auth/dal";
import type { SessionUser } from "@/lib/auth/session";

/** Shared by /api/spotify/connect and /api/spotify/callback (not a route). */

export const SETTINGS_PATH = "/admin/settings/social";

export type ConnectOutcome = "connected" | "cancelled" | "error" | "not-configured";

const isProduction = process.env.NODE_ENV === "production";

/** One-time OAuth `state`, scoped to /api/spotify and valid for 10 minutes. */
export const STATE_COOKIE = isProduction ? "__Secure-bsk_spotify_state" : "bsk_spotify_state";
export const STATE_MAX_AGE_SECONDS = 10 * 60;

export function stateCookieOptions(maxAge: number) {
  return { httpOnly: true, secure: isProduction, sameSite: "lax" as const, path: "/api/spotify", maxAge };
}

/** The signed-in owner, or null. Other failures (e.g. the database is down) propagate. */
export async function currentOwner(): Promise<SessionUser | null> {
  try {
    return (await requireAdmin()).user;
  } catch (err) {
    if (err instanceof UnauthorizedError) return null;
    throw err;
  }
}

export function redirectTo(request: NextRequest, path: string): NextResponse {
  const response = NextResponse.redirect(new URL(path, request.url));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export function loginRedirect(request: NextRequest): NextResponse {
  return redirectTo(request, `/admin/login?next=${encodeURIComponent(SETTINGS_PATH)}`);
}

/** Back to Settings → Social with the outcome; always clears the state cookie. */
export function settingsRedirect(request: NextRequest, outcome: ConnectOutcome): NextResponse {
  const response = redirectTo(request, `${SETTINGS_PATH}?spotify=${outcome}`);
  response.cookies.set(STATE_COOKIE, "", stateCookieOptions(0));
  return response;
}

/** Constant-time comparison of the returned `state` with the cookie. */
export function sameState(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}
