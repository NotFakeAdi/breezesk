import type { NextRequest } from "next/server";
import { logActivity } from "@/lib/activity";
import { exchangeCode, spotifyConfigured } from "@/lib/spotify";
import { currentOwner, loginRedirect, sameState, settingsRedirect, STATE_COOKIE, stateCookieOptions } from "../_oauth";

/**
 * Owner only: Spotify redirects here after the consent screen. Checks the
 * one-time `state` against the cookie set by /api/spotify/connect, trades the
 * code for tokens (stored server side), then returns to Settings → Social
 * with `?spotify=connected | cancelled | error | not-configured`.
 */
export async function GET(request: NextRequest) {
  const owner = await currentOwner();
  if (!owner) {
    const response = loginRedirect(request);
    response.cookies.set(STATE_COOKIE, "", stateCookieOptions(0));
    return response;
  }

  const params = request.nextUrl.searchParams;
  const error = params.get("error");
  if (error) return settingsRedirect(request, error === "access_denied" ? "cancelled" : "error");

  const state = params.get("state") ?? "";
  const expected = request.cookies.get(STATE_COOKIE)?.value ?? "";
  if (!sameState(state, expected)) return settingsRedirect(request, "error");

  if (!spotifyConfigured()) return settingsRedirect(request, "not-configured");
  const code = params.get("code") ?? "";
  if (!code || code.length > 2048) return settingsRedirect(request, "error");

  try {
    const account = await exchangeCode(code);
    await logActivity({
      userId: owner.id,
      action: "settings.changed",
      entityType: "spotify",
      summary: `Connected Spotify (${account.displayName})`,
    });
  } catch (err) {
    console.warn(`[spotify] connect failed (${err instanceof Error ? err.message.slice(0, 120) : "unknown error"})`);
    return settingsRedirect(request, "error");
  }
  return settingsRedirect(request, "connected");
}
