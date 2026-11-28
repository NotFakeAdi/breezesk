import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { getAllPublicArticles, getArticleBySlug } from "@/lib/public/queries";
import { cardResponse, renderCard } from "@/lib/public/og";
import { getSiteSettings } from "@/lib/settings";

/**
 * A share card for one article: its section, title, author and date. Used
 * when the article has neither a social image nor a cover of its own.
 */
async function articleCard(slug: string) {
  "use cache";
  cacheLife("editorial");
  cacheTag(TAGS.articles, TAGS.settings);
  const [result, { general, appearance }] = await Promise.all([getArticleBySlug(slug), getSiteSettings()]);
  if (!result || !("article" in result)) return null;
  const { article } = result;
  const date = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: process.env.NEXT_PUBLIC_SITE_TIMEZONE || "UTC",
  }).format(new Date(article.publishedAt));
  const author = article.authorName || general.authorName;
  return renderCard({
    variant: "article",
    kicker: article.category?.name ?? "Notebook",
    title: article.title,
    footer: [author, date, article.readingMinutes ? `${article.readingMinutes} min read` : null].filter(Boolean).join("  ·  "),
    siteName: general.siteName,
    accent: appearance.accent,
    paper: appearance.paper,
  });
}

export async function generateStaticParams() {
  const articles = await getAllPublicArticles(200);
  return articles.length ? articles.map((a) => ({ slug: a.slug })) : [{ slug: "__placeholder__" }];
}

export async function GET(_request: Request, { params }: RouteContext<"/og/articles/[slug]">) {
  const { slug } = await params;
  const png = await articleCard(slug);
  if (!png) return new Response("Not found", { status: 404 });
  return cardResponse(png);
}
