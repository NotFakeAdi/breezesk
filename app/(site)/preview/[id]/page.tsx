import type { Metadata } from "next";
import { eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { db, schema } from "@/db";
import { ArticleView } from "@/components/site/ArticleView";
import { getEditorArticle } from "@/lib/articles/service";
import { requireAdminPage } from "@/lib/auth/dal";
import { collectMediaIds, normalizeDoc } from "@/lib/content/sanitize";
import { countWords, extractText, readingMinutes } from "@/lib/content/text";
import { formatDate } from "@/lib/format";
import { getMediaByIds } from "@/lib/media/service";
import type { ArticleDetail } from "@/lib/public/queries";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

/** Admin-only preview of the editor's current state (including unpublished edits). */
async function Preview({ params }: { params: PageProps<"/preview/[id]">["params"] }) {
  const { user } = await requireAdminPage();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const article = await getEditorArticle(id);
  if (!article) notFound();

  const state = article.state;
  const content = normalizeDoc(state.content);
  const text = extractText(content);
  const words = countWords(text);
  const [category] = state.categoryId
    ? await db().select().from(schema.categories).where(eq(schema.categories.id, state.categoryId))
    : [];
  const tags = state.tagIds.length
    ? await db().select({ id: schema.tags.id, name: schema.tags.name, slug: schema.tags.slug }).from(schema.tags).where(inArray(schema.tags.id, state.tagIds))
    : [];
  const media = await getMediaByIds([...collectMediaIds(content), state.coverImageId, state.ogImageId].filter((v): v is string => !!v));
  const { appearance, general } = await getSiteSettings();
  const publishedAt = article.publishedAt ?? article.updatedAt;

  const detail: ArticleDetail = {
    id: article.id,
    title: state.title || "Untitled",
    slug: state.slug,
    excerpt: state.excerpt,
    publishedAt,
    readingMinutes: readingMinutes(content, words),
    featured: state.featured,
    category: category ? { id: category.id, name: category.name, slug: category.slug } : null,
    cover: state.coverImageId ? (media.get(state.coverImageId) ?? null) : null,
    content,
    layout: state.layout,
    showToc: state.showToc,
    revisedAt: article.revisedAt,
    wordCount: words,
    seoTitle: state.seoTitle,
    seoDescription: state.seoDescription,
    canonicalUrl: state.canonicalUrl,
    ogImage: state.ogImageId ? (media.get(state.ogImageId) ?? null) : null,
    authorName: user.name,
    tags,
    media: Object.fromEntries(media),
  };

  const statusLine =
    article.status === "published"
      ? article.hasPendingChanges
        ? "Published — showing unpublished changes"
        : "Published"
      : article.status === "scheduled"
        ? `Scheduled for ${formatDate(article.publishedAt)}`
        : article.status === "archived"
          ? "Archived — not visible to readers"
          : "Draft — not visible to readers";

  return (
    <>
      <div className="sticky top-14 z-30 border-b border-accent bg-accent text-paper md:top-16">
        <div className="container-page flex h-10 items-center justify-between gap-4">
          <p className="label truncate">Preview · {statusLine}</p>
          <Link href={`/admin/articles/${article.id}/edit`} className="label shrink-0 underline underline-offset-4">
            Back to editor
          </Link>
        </div>
      </div>
      <ArticleView article={detail} related={[]} showProgress={appearance.showReadingProgress} siteName={general.siteName} showBack={false} />
    </>
  );
}

export default function PreviewPage({ params }: PageProps<"/preview/[id]">) {
  return (
    <Suspense fallback={<div className="container-page py-32 text-center meta">Loading preview…</div>}>
      <Preview params={params} />
    </Suspense>
  );
}
