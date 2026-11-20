"use server";

import { refresh } from "next/cache";
import { logActivity } from "../activity";
import { requireAdmin } from "../auth/dal";
import { disconnectSpotify } from "../spotify";

/**
 * Settings → Social → Spotify. Connecting goes through the
 * /api/spotify/connect → /api/spotify/callback OAuth redirect (route
 * handlers); disconnecting is this Server Action.
 */

export type SpotifyActionResult = { ok: true } | { ok: false; error: string };

export async function disconnectSpotifyAction(): Promise<SpotifyActionResult> {
  try {
    const { user } = await requireAdmin();
    await disconnectSpotify();
    await logActivity({ userId: user.id, action: "settings.changed", entityType: "spotify", summary: "Disconnected Spotify" });
  } catch (err) {
    if (err instanceof Error && err.name === "UnauthorizedError")
      return { ok: false, error: "Your session has expired. Sign in again in another tab, then retry." };
    console.error(err);
    return { ok: false, error: "Could not disconnect Spotify. Please try again." };
  }
  // The settings page is rendered per request; refresh it so it shows the new state.
  refresh();
  return { ok: true };
}
