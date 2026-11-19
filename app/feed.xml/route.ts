import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { getFeedItems } from "@/lib/public/queries";
import { absoluteUrl } from "@/lib/public/site";
import { getSiteSettings } from "@/lib/settings";
import { summarise } from "@/lib/content/text";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

async function buildFeed(): Promise<string> {
  "use cache";
  cacheLife("editorial");
  cacheTag(TAGS.articles, TAGS.settings);
  const [{ general }, items] = await Promise.all([getSiteSettings(), getFeedItems(30)]);
  const self = absoluteUrl("/feed.xml");
  const lastBuild = items[0]?.publishedAt ?? new Date(0).toISOString();

  const entries = items
    .map((item) => {
      const url = absoluteUrl(`/articles/${item.slug}`);
      const description = item.excerpt || summarise(item.contentText, 400);
      return `    <item>
      <title>${esc(item.title)}</title>
      <link>${esc(url)}</link>
      <guid isPermaLink="true">${esc(url)}</guid>
      <pubDate>${new Date(item.publishedAt).toUTCString()}</pubDate>
      ${item.categoryName ? `<category>${esc(item.categoryName)}</category>` : ""}
      <description>${esc(description)}</description>
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(general.siteName)}</title>
    <link>${esc(absoluteUrl("/"))}</link>
    <description>${esc(general.description)}</description>
    <language>en</language>
    <lastBuildDate>${new Date(lastBuild).toUTCString()}</lastBuildDate>
    <atom:link href="${esc(self)}" rel="self" type="application/rss+xml" />
${entries}
  </channel>
</rss>`;
}

export async function GET() {
  return new Response(await buildFeed(), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=86400",
    },
  });
}
