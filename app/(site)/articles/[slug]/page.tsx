import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ArticleView } from "@/components/site/ArticleView";
import { getAllPublicArticles, getArticleBySlug, getRelatedArticles } from "@/lib/public/queries";
import { absoluteUrl } from "@/lib/public/site";
import { getSiteSettings } from "@/lib/settings";

/**
 * The slug is resolved before rendering (not streamed behind Suspense) so an
 * unknown slug returns a real 404 status instead of a soft 404. Known slugs
 * are prerendered by generateStaticParams, so this only affects new URLs.
 */
export const instant = false;

export async function generateStaticParams() {
  const articles = await getAllPublicArticles(200);
  // Cache Components requires at least one entry; unknown slugs render on demand.
  return articles.length ? articles.map((a) => ({ slug: a.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/articles/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const result = await getArticleBySlug(slug);
  // Next adds the noindex tag to 404s itself.
  if (!result || !("article" in result)) return { title: "Page not found" };
  const { article } = result;
  const title = article.seoTitle || article.title;
  const description = article.seoDescription || article.excerpt;
  const image = article.ogImage ?? article.cover;
  const canonical = article.canonicalUrl || `/articles/${article.slug}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title,
      description,
      url: `/articles/${article.slug}`,
      publishedTime: article.publishedAt,
      modifiedTime: article.revisedAt ?? article.publishedAt,
      section: article.category?.name,
      tags: article.tags.map((t) => t.name),
      authors: article.authorName ? [article.authorName] : undefined,
      ...(image ? { images: [{ url: image.url, width: image.width ?? undefined, height: image.height ?? undefined, alt: image.alt }] } : {}),
    },
    twitter: { card: "summary_large_image", title, description, ...(image ? { images: [image.url] } : {}) },
  };
}

export default async function ArticlePage({ params }: PageProps<"/articles/[slug]">) {
  const { slug } = await params;
  const result = await getArticleBySlug(slug);
  if (!result) notFound();
  if ("redirectTo" in result) permanentRedirect(`/articles/${result.redirectTo}`);

  const { article } = result;
  const [related, { appearance, general }] = await Promise.all([
    getRelatedArticles(article.id, article.category?.id ?? null, article.tags.map((t) => t.id)),
    getSiteSettings(),
  ]);

  const image = article.ogImage ?? article.cover;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.seoDescription || article.excerpt || undefined,
    datePublished: article.publishedAt,
    dateModified: article.revisedAt ?? article.publishedAt,
    wordCount: article.wordCount,
    articleSection: article.category?.name,
    keywords: article.tags.map((t) => t.name).join(", ") || undefined,
    image: image ? [image.url.startsWith("http") ? image.url : absoluteUrl(image.url)] : undefined,
    mainEntityOfPage: absoluteUrl(`/articles/${article.slug}`),
    author: { "@type": "Person", name: article.authorName || general.authorName, url: absoluteUrl("/about") },
    publisher: { "@type": "Organization", name: general.siteName, url: absoluteUrl("/") },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ArticleView article={article} related={related} showProgress={appearance.showReadingProgress} siteName={general.siteName} />
    </>
  );
}
