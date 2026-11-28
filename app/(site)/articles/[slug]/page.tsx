import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ArticleView } from "@/components/site/ArticleView";
import { getAllPublicArticles, getArticleBySlug, getRelatedArticles } from "@/lib/public/queries";
import { absoluteUrl, breadcrumbJsonLd, jsonLdString, SAMPLE_TAG_SLUG } from "@/lib/public/site";
import type { MediaItem } from "@/lib/media/service";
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
  const canonical = article.canonicalUrl || `/articles/${article.slug}`;
  const image = shareImageFor(article);
  const isSample = article.tags.some((t) => t.slug === SAMPLE_TAG_SLUG);
  return {
    title,
    description,
    alternates: { canonical },
    // Seeded sample articles stay readable but out of search results.
    ...(isSample ? { robots: { index: false, follow: true } } : {}),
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
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: image.url, alt: image.alt }] },
  };
}

/** The social image, else the cover, else a generated card with the title. */
function shareImageFor(article: { slug: string; title: string; ogImage: MediaItem | null; cover: MediaItem | null }) {
  const media = article.ogImage ?? article.cover;
  if (media) return { url: media.url, width: media.width ?? undefined, height: media.height ?? undefined, alt: media.alt || article.title };
  return { url: `/og/articles/${article.slug}`, width: 1200, height: 630, alt: article.title };
}

export default async function ArticlePage({ params }: PageProps<"/articles/[slug]">) {
  const { slug } = await params;
  const result = await getArticleBySlug(slug);
  if (!result) notFound();
  if ("redirectTo" in result) permanentRedirect(`/articles/${result.redirectTo}`);

  const { article } = result;
  const [related, { appearance, general, social }] = await Promise.all([
    getRelatedArticles(article.id, article.category?.id ?? null, article.tags.map((t) => t.id)),
    getSiteSettings(),
  ]);

  const image = shareImageFor(article);
  const url = absoluteUrl(`/articles/${article.slug}`);
  const profiles = social.links.filter((l) => l.url.startsWith("https://")).map((l) => l.url);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: article.title,
        description: article.seoDescription || article.excerpt || undefined,
        datePublished: article.publishedAt,
        dateModified: article.revisedAt ?? article.publishedAt,
        wordCount: article.wordCount,
        timeRequired: article.readingMinutes ? `PT${article.readingMinutes}M` : undefined,
        articleSection: article.category?.name,
        keywords: article.tags.map((t) => t.name).join(", ") || undefined,
        inLanguage: "en",
        isAccessibleForFree: true,
        image: [image.url.startsWith("http") ? image.url : absoluteUrl(image.url)],
        mainEntityOfPage: url,
        author: {
          "@type": "Person",
          name: article.authorName || general.authorName,
          url: absoluteUrl("/about"),
          ...(profiles.length ? { sameAs: profiles } : {}),
        },
        publisher: {
          "@type": "Organization",
          name: general.siteName,
          url: absoluteUrl("/"),
          logo: { "@type": "ImageObject", url: absoluteUrl("/apple-icon.png"), width: 180, height: 180 },
        },
        isPartOf: { "@type": "WebSite", name: general.siteName, url: absoluteUrl("/") },
      },
      breadcrumbJsonLd([
        { name: general.siteName, path: "/" },
        ...(article.category ? [{ name: article.category.name, path: `/category/${article.category.slug}` }] : []),
        { name: article.title, path: `/articles/${article.slug}` },
      ]),
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <ArticleView article={article} related={related} showProgress={appearance.showReadingProgress} siteName={general.siteName} />
    </>
  );
}
