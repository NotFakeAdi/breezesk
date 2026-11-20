import { connection } from "next/server";
import { getNowPlaying } from "@/lib/spotify";

/**
 * Public: the owner's Spotify "now playing" (or last played) track as
 * `NowPlaying` JSON. Never includes tokens or secrets.
 *
 * Runs per request (`connection()` keeps it out of the build-time prerender);
 * the CDN keeps each response for 15s and may serve it stale for 30s more
 * while refreshing, so Spotify sees at most a few calls a minute.
 */
export async function GET() {
  await connection();
  const nowPlaying = await getNowPlaying();
  return Response.json(nowPlaying, {
    headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" },
  });
}
