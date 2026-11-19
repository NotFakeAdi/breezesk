import { and, eq, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { publicArticleWhere } from "@/lib/articles/service";

/**
 * Cookieless analytics beacon. Stores only aggregated daily counters:
 * views per article, views per page group, and referring hostnames.
 * No IP addresses, user agents, cookies or identifiers are stored.
 */

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot|discordbot|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|go-http-client|axios|node-fetch/i;

function pathGroup(path: string): string | null {
  if (path === "/") return "home";
  if (path.startsWith("/admin") || path.startsWith("/preview") || path.startsWith("/api")) return null;
  const first = path.split("/")[1];
  switch (first) {
    case "articles":
      return "article";
    case "category":
      return "category";
    case "tag":
      return "tag";
    case "archive":
      return "archive";
    case "search":
      return "search";
    case "about":
      return "about";
    default:
      return "other";
  }
}

export async function POST(request: NextRequest) {
  const ok = new NextResponse(null, { status: 204 });
  try {
    const ua = request.headers.get("user-agent") ?? "";
    if (!ua || BOT.test(ua) || request.headers.get("sec-purpose")?.includes("prefetch")) return ok;
    const origin = request.headers.get("origin");
    if (origin && origin !== request.nextUrl.origin) return ok;

    const raw = await request.text();
    if (raw.length > 1000) return ok;
    const body = JSON.parse(raw) as { path?: unknown; referrer?: unknown };
    const path = typeof body.path === "string" ? body.path.slice(0, 300).split("?")[0] : "";
    if (!path.startsWith("/")) return ok;
    const group = pathGroup(path);
    if (!group) return ok;

    const day = new Date().toISOString().slice(0, 10);
    const database = db();

    await database
      .insert(schema.siteViewsDaily)
      .values({ day, pathGroup: group, views: 1 })
      .onConflictDoUpdate({
        target: [schema.siteViewsDaily.day, schema.siteViewsDaily.pathGroup],
        set: { views: sql`${schema.siteViewsDaily.views} + 1` },
      });

    if (group === "article") {
      const slug = decodeURIComponent(path.split("/")[2] ?? "").slice(0, 100);
      const [article] = slug
        ? await database
            .select({ id: schema.articles.id })
            .from(schema.articles)
            .where(and(eq(schema.articles.slug, slug), publicArticleWhere()))
            .limit(1)
        : [];
      if (article) {
        await database
          .insert(schema.articleViewsDaily)
          .values({ articleId: article.id, day, views: 1 })
          .onConflictDoUpdate({
            target: [schema.articleViewsDaily.articleId, schema.articleViewsDaily.day],
            set: { views: sql`${schema.articleViewsDaily.views} + 1` },
          });
      }
    }

    if (typeof body.referrer === "string" && /^[a-z0-9.-]{1,253}$/i.test(body.referrer)) {
      const host = body.referrer.toLowerCase().replace(/^www\./, "");
      if (host !== request.nextUrl.hostname) {
        await database
          .insert(schema.referrersDaily)
          .values({ day, host, views: 1 })
          .onConflictDoUpdate({
            target: [schema.referrersDaily.day, schema.referrersDaily.host],
            set: { views: sql`${schema.referrersDaily.views} + 1` },
          });
      }
    }
  } catch {
    // Analytics must never error for readers.
  }
  return ok;
}
