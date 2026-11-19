import type { ArticleStatus, EditorArticle, EditorState } from "@/lib/articles/schema";
import { countWords, extractText, readingMinutes } from "@/lib/content/text";
import type { JSONContent } from "@/lib/content/types";
import { slugify } from "@/lib/slug";

/** Everything in EditorState except the document body (which lives in Tiptap). */
export type Meta = Omit<EditorState, "content">;

export type ArticleInfo = {
  status: ArticleStatus;
  publishedAt: string | null;
  hasPendingChanges: boolean;
  liveSlug: string;
};

export type TaxonomyItem = { id: string; name: string; slug: string };
export type Taxonomy = { categories: TaxonomyItem[]; tags: TaxonomyItem[] };

export type Stats = { words: number; minutes: number; text: string; footnotes: string[] };

export const CANONICAL_RE = /^https:\/\/[^\s]+$/;

/**
 * ProseMirror keeps node attrs in null-prototype objects, which React cannot
 * serialise as Server Action arguments (they arrive as unreadable temporary
 * references). Always send a plain-object copy.
 */
export function plainDoc(doc: unknown): JSONContent {
  return JSON.parse(JSON.stringify(doc)) as JSONContent;
}

export function isCommitted(status: ArticleStatus) {
  return status === "published" || status === "scheduled";
}

export function metaFrom(state: EditorState): Meta {
  const { content: _content, ...meta } = state;
  return meta;
}

export function infoFrom(article: EditorArticle): ArticleInfo {
  return {
    status: article.status,
    publishedAt: article.publishedAt,
    hasPendingChanges: article.hasPendingChanges,
    liveSlug: article.liveSlug,
  };
}

/** The slug follows the title until edited by hand — but never for anything that has been public. */
export function initialSlugAuto(article: EditorArticle): boolean {
  if (article.status !== "draft" || article.publishedAt) return false;
  const { slug, title } = article.state;
  return !slug || slug === slugify(title) || /^untitled(-|$)/.test(slug);
}

export function computeStats(doc: JSONContent | null | undefined): Stats {
  const text = extractText(doc);
  const words = countWords(text);
  const footnotes: string[] = [];
  const walk = (n: JSONContent) => {
    if (n.type === "footnote" && typeof n.attrs?.content === "string" && n.attrs.content.trim()) footnotes.push(n.attrs.content);
    n.content?.forEach(walk);
  };
  if (doc) walk(doc);
  return { words, minutes: readingMinutes(doc, words), text, footnotes };
}
