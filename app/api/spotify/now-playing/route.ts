import { connection } from "next/server";
import { getNowPlaying } from "@/lib/spotify";

/**
 * Public: the owner's Spotify "now playing" (or last played) track as
 * `NowPlaying` JSON. Never includes tokens or secrets.
 *
 * Runs per request (`connection()` keeps it out of the build-time prerender).
 * The CDN keeps each response for 3s and never serves it stale, so a track
 * change reaches visitors within a few seconds; together with the short
 * in-memory cache in `getNowPlaying`, Spotify still sees at most one call
 * every few seconds however many people have the page open.
 */
export async function GET() {
  await connection();
  const nowPlaying = await getNowPlaying();
  return Response.json(nowPlaying, {
    headers: { "Cache-Control": "public, s-maxage=3" },
  });
}
