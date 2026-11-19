import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { promoteDueScheduled } from "@/lib/articles/service";
import { purgeExpiredSessions } from "@/lib/auth/session";
import { purgeStaleUploads } from "@/lib/media/service";
import { invalidate, TAGS } from "@/lib/revalidate";

/**
 * Scheduled-publishing job. Vercel Cron calls this with
 * `Authorization: Bearer $CRON_SECRET` (see vercel.json); any other
 * scheduler can do the same. It flips due "scheduled" articles to
 * "published" and purges public caches so they appear immediately, then
 * does light housekeeping. Visibility itself is time-based, so a late or
 * missed run never hides a due article for longer than the cache lifetime.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "");
  const expected = Buffer.from(secret ?? "");
  if (!secret || secret.length < 32 || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const promoted = await promoteDueScheduled();
  if (promoted.length) {
    invalidate([TAGS.articles, TAGS.taxonomy, ...promoted.map((p) => TAGS.article(p.id))], "route");
  }
  const [stale] = await Promise.all([purgeStaleUploads(), purgeExpiredSessions()]);

  return NextResponse.json({
    ok: true,
    published: promoted.map((p) => p.title),
    staleUploadsRemoved: stale,
  });
}
