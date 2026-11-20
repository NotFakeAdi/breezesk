import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { buildAuthorizeUrl, spotifyConfigured } from "@/lib/spotify";
import {
  currentOwner,
  loginRedirect,
  settingsRedirect,
  STATE_COOKIE,
  STATE_MAX_AGE_SECONDS,
  stateCookieOptions,
} from "../_oauth";

/**
 * Owner only: starts the Spotify OAuth flow. Sets a random one-time `state`
 * cookie and sends the browser to Spotify's consent screen, which returns to
 * /api/spotify/callback.
 */
export async function GET(request: NextRequest) {
  if (!(await currentOwner())) return loginRedirect(request);
  if (!spotifyConfigured()) return settingsRedirect(request, "not-configured");

  const state = randomBytes(32).toString("base64url");
  const response = NextResponse.redirect(buildAuthorizeUrl(state));
  response.headers.set("Cache-Control", "private, no-store");
  response.cookies.set(STATE_COOKIE, state, stateCookieOptions(STATE_MAX_AGE_SECONDS));
  return response;
}
