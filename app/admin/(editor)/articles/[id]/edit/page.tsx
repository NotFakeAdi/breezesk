import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArticleEditor } from "@/components/editor/ArticleEditor";
import { getEditorArticle, listTaxonomy } from "@/lib/articles/service";
import { requireAdminPage } from "@/lib/auth/dal";
import { siteUrl } from "@/lib/env";
import { getMediaByIds } from "@/lib/media/service";

export const metadata: Metadata = { title: "Editor" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Article editor. Everything here is request-time (session, params, DB) and
 * renders under the Suspense boundary provided by ./loading.tsx — the
 * skeleton is the prerendered shell; nothing below is prerendered.
 */
export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  await requireAdminPage();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [article, taxonomy] = await Promise.all([getEditorArticle(id), listTaxonomy()]);
  if (!article) notFound();

  const mediaIds = [article.state.coverImageId, article.state.ogImageId].filter((v): v is string => !!v);
  const media = await getMediaByIds(mediaIds);

  return (
    <ArticleEditor
      key={article.id}
      article={article}
      taxonomy={taxonomy}
      media={Object.fromEntries(media)}
      siteUrl={siteUrl()}
    />
  );
}
