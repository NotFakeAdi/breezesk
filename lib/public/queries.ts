import "server-only";
import { and, asc, count, desc, eq, inArray, notInArray, sql, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/db";
import { publicArticleWhere } from "../articles/service";
import { TAGS } from "../cache";
import { collectMediaIds } from "../content/sanitize";
import { summarise } from "../content/text";
import type { JSONContent } from "../content/types";
import { DEFAULT_SECTIONS, isSectionType, type HomepageSection } from "../homepage/schema";
import { getMediaByIds, type MediaItem } from "../media/service";

/**
 * Public read model. Every function here is cached ("use cache") with the
 * `editorial` lifetime and tagged so admin mutations can purge it.
 * Dates are returned as ISO strings so results serialise cleanly.
 */

export type CategoryRef = { id: string; name: string; slug: string };

export type ArticleCard = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  publishedAt: string;
  readingMinutes: number;
  featured: boolean;
  category: CategoryRef | null;
  cover: MediaItem | null;
};

export type ArticleDetail = ArticleCard & {
  content: JSONContent;
  layout: "standard" | "feature" | "essay";
  showToc: boolean;
  revisedAt: string | null;
  wordCount: number;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  ogImage: MediaItem | null;
  authorName: string | null;
  tags: { id: string; name: string; slug: string }[];
  media: Record<string, MediaItem>;
};

export const PAGE_SIZE = 12;

const a = schema.articles;

/** Articles carrying this tag are the seed script's samples: shown on the site, kept out of search and feeds. */
export const SAMPLE_TAG_SLUG = "sample";

/** SQL condition: the article is not tagged as a sample. */
function notSample(): SQL {
  return sql`not exists (
    select 1 from ${schema.articleTags}
    inner join ${schema.tags} on ${schema.tags.id} = ${schema.articleTags.tagId}
    where ${schema.articleTags.articleId} = ${a.id} and ${schema.tags.slug} = ${SAMPLE_TAG_SLUG}
  )`;
}

const cardColumns = {
  id: a.id,
  title: a.title,
  slug: a.slug,
  excerpt: a.excerpt,
  publishedAt: a.publishedAt,
  readingMinutes: a.readingMinutes,
  featured: a.featured,
  coverImageId: a.coverImageId,
  categoryId: schema.categories.id,
  categoryName: schema.categories.name,
  categorySlug: schema.categories.slug,
};

type CardRow = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  publishedAt: Date | null;
  readingMinutes: number;
  featured: boolean;
  coverImageId: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categorySlug: string | null;
};

async function toCards(rows: CardRow[]): Promise<ArticleCard[]> {
  const media = await getMediaByIds(rows.map((r) => r.coverImageId).filter((v): v is string => !!v));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    slug: r.slug,
    excerpt: r.excerpt,
    publishedAt: (r.publishedAt ?? new Date(0)).toISOString(),
    readingMinutes: r.readingMinutes,
    featured: r.featured,
    category: r.categoryId && r.categoryName && r.categorySlug ? { id: r.categoryId, name: r.categoryName, slug: r.categorySlug } : null,
    cover: r.coverImageId ? (media.get(r.coverImageId) ?? null) : null,
  }));
}

function cardQuery(where: SQL | undefined) {
  return db()
    .select(cardColumns)
    .from(a)
    .leftJoin(schema.categories, eq(schema.categories.id, a.categoryId))
    .where(and(publicArticleWhere(), where));
}

function tagAll() {
  cacheLife("editorial");
  cacheTag(TAGS.articles, TAGS.taxonomy, TAGS.media);
}

/* ------------------------------------------------------------------ */

export async function getLatestArticles(opts: { limit: number; offset?: number; categoryId?: string | null; excludeIds?: string[] }) {
  "use cache";
  tagAll();
  const rows = await cardQuery(
    and(
      opts.categoryId ? eq(a.categoryId, opts.categoryId) : undefined,
      opts.excludeIds?.length ? notInArray(a.id, opts.excludeIds) : undefined,
    ),
  )
    .orderBy(desc(a.publishedAt))
    .limit(opts.limit)
    .offset(opts.offset ?? 0);
  return toCards(rows);
}

/** The chosen article, else the newest featured one, else the newest article. */
export async function getFeaturedArticle(articleId: string | null): Promise<ArticleCard | null> {
  "use cache";
  tagAll();
  let row: CardRow | undefined;
  if (articleId) [row] = await cardQuery(eq(a.id, articleId)).limit(1);
  if (!row) [row] = await cardQuery(eq(a.featured, true)).orderBy(desc(a.publishedAt)).limit(1);
  if (!row) [row] = await cardQuery(undefined).orderBy(desc(a.publishedAt)).limit(1);
  if (!row) return null;
  const [card] = await toCards([row]);
  if (card.excerpt.trim()) return card;
  // The featured block always carries a short description: the SEO
  // description if there is one, otherwise the article's opening lines.
  const [extra] = await db().select({ seo: a.seoDescription, text: a.contentText }).from(a).where(eq(a.id, card.id)).limit(1);
  return { ...card, excerpt: extra?.seo.trim() || openingLines(extra?.text ?? "") };
}

/**
 * Where a sentence can end: a stop (plus any closing quotes or brackets)
 * followed by a space or the end of the line. Needing the space keeps
 * numbers and web addresses whole ("rose 3.5%", "breezesk.com").
 */
const SENTENCE_END = /[.!?…]+["'’”)\]]*(?= |$)/g;
/** A full stop after an initial ("U.S.", "J. K.") or a short form like "Mr." or "e.g." rarely ends a sentence. */
const SHORT_FORM = /(?:^|[\s.(])(?:\p{L}|Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|vs|approx|Inc|Ltd|Corp)\.$/iu;

/** Offsets just past each sentence end in a single line of text. */
function sentenceEnds(line: string): number[] {
  const ends: number[] = [];
  for (const match of line.matchAll(SENTENCE_END)) {
    const end = match.index + match[0].length;
    // "e.g. a chart", "wait… what": a lower-case word next means the sentence goes on.
    if (/^\p{Ll}/u.test(line.slice(end).trimStart())) continue;
    if (match[0] === "." && SHORT_FORM.test(line.slice(0, end))) continue;
    ends.push(end);
  }
  return ends;
}

/** Whole sentences from the start of a text, up to about `max` characters. */
export function openingLines(text: string, max = 200): string {
  // contentText keeps each block (paragraph, heading, caption) on its own line;
  // reading line by line stops a heading from running into the first sentence.
  const lines = text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  let out = "";
  for (const line of lines) {
    const ends = sentenceEnds(line);
    // A heading or caption before the first paragraph is skipped; once there
    // is text, a line without a whole sentence (the next heading) ends it.
    if (!ends.length) {
      if (out) break;
      continue;
    }
    let from = 0;
    for (const end of ends) {
      const next = `${out} ${line.slice(from, end).trim()}`.trim();
      // The first sentence alone is too long: cut that paragraph instead.
      if (next.length > max) return out || summarise(line, max);
      out = next;
      from = end;
    }
    // The paragraph trails off without a stop: end with its last whole sentence.
    if (from < line.length) break;
  }
  return out || summarise(text, max);
}

export async function getArticlesByIds(ids: string[]): Promise<ArticleCard[]> {
  "use cache";
  tagAll();
  if (!ids.length) return [];
  const rows = await cardQuery(inArray(a.id, ids));
  const cards = await toCards(rows);
  const byId = new Map(cards.map((c) => [c.id, c]));
  return ids.map((id) => byId.get(id)).filter((c): c is ArticleCard => !!c);
}

export async function getPublicStats() {
  "use cache";
  tagAll();
  const [row] = await db()
    .select({
      total: count(),
      latest: sql<Date | null>`max(${a.publishedAt})`,
      first: sql<Date | null>`min(${a.publishedAt})`,
      words: sql<number>`coalesce(sum(${a.wordCount}), 0)::int`,
      minutes: sql<number>`coalesce(sum(${a.readingMinutes}), 0)::int`,
    })
    .from(a)
    .where(publicArticleWhere());
  const latest = row?.latest ? new Date(row.latest) : null;
  const first = row?.first ? new Date(row.first) : null;
  return {
    total: row?.total ?? 0,
    latest: latest ? latest.toISOString() : null,
    first: first ? first.toISOString() : null,
    words: row?.words ?? 0,
    minutes: row?.minutes ?? 0,
  };
}

/**
 * The most-read public articles over the last `days` days, best first.
 * Counts come from the cookieless daily view tallies; they are used for
 * ordering only and are not returned.
 */
export async function getMostRead(days: number, limit: number): Promise<ArticleCard[]> {
  "use cache";
  tagAll();
  cacheTag(TAGS.analytics);
  const v = schema.articleViewsDaily;
  const top = await db()
    .select({ id: v.articleId })
    .from(v)
    .innerJoin(a, eq(a.id, v.articleId))
    .where(and(publicArticleWhere(), sql`${v.day} > current_date - ${days}::int`))
    .groupBy(v.articleId)
    .having(sql`sum(${v.views}) > 0`)
    .orderBy(desc(sql`sum(${v.views})`), desc(sql`max(${a.publishedAt})`))
    .limit(limit);
  return getArticlesByIds(top.map((r) => r.id));
}

/* ------------------------------------------------------------------ */

export type ArticleLookup = { article: ArticleDetail } | { redirectTo: string } | null;

export async function getArticleBySlug(slug: string): Promise<ArticleLookup> {
  "use cache";
  tagAll();
  const [row] = await db()
    .select({
      ...cardColumns,
      content: a.content,
      layout: a.layout,
      showToc: a.showToc,
      revisedAt: a.revisedAt,
      wordCount: a.wordCount,
      seoTitle: a.seoTitle,
      seoDescription: a.seoDescription,
      canonicalUrl: a.canonicalUrl,
      ogImageId: a.ogImageId,
      authorName: schema.users.name,
    })
    .from(a)
    .leftJoin(schema.categories, eq(schema.categories.id, a.categoryId))
    .leftJoin(schema.users, eq(schema.users.id, a.authorId))
    .where(and(publicArticleWhere(), eq(a.slug, slug)))
    .limit(1);

  if (!row) {
    const [old] = await db()
      .select({ slug: a.slug })
      .from(schema.articleSlugHistory)
      .innerJoin(a, eq(a.id, schema.articleSlugHistory.articleId))
      .where(and(eq(schema.articleSlugHistory.slug, slug), publicArticleWhere()))
      .limit(1);
    return old ? { redirectTo: old.slug } : null;
  }

  cacheTag(TAGS.article(row.id));
  const [card] = await toCards([row]);
  const tags = await db()
    .select({ id: schema.tags.id, name: schema.tags.name, slug: schema.tags.slug })
    .from(schema.articleTags)
    .innerJoin(schema.tags, eq(schema.tags.id, schema.articleTags.tagId))
    .where(eq(schema.articleTags.articleId, row.id))
    .orderBy(asc(schema.tags.name));
  const media = await getMediaByIds([...collectMediaIds(row.content), ...(row.ogImageId ? [row.ogImageId] : [])]);

  return {
    article: {
      ...card,
      content: row.content,
      layout: row.layout,
      showToc: row.showToc,
      revisedAt: row.revisedAt?.toISOString() ?? null,
      wordCount: row.wordCount,
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      canonicalUrl: row.canonicalUrl,
      ogImage: row.ogImageId ? (media.get(row.ogImageId) ?? null) : null,
      authorName: row.authorName,
      tags,
      media: Object.fromEntries(media),
    },
  };
}

/** Same category first, then shared tags, then latest — never the article itself. */
export async function getRelatedArticles(articleId: string, categoryId: string | null, tagIds: string[], limit = 3) {
  "use cache";
  tagAll();
  const score = sql<number>`(
    (case when ${categoryId ? sql`${a.categoryId} = ${categoryId}` : sql`false`} then 2 else 0 end) +
    (select count(*) from article_tags t where t.article_id = ${a.id} and ${
      tagIds.length ? sql`t.tag_id in (${sql.join(tagIds.map((t) => sql`${t}`), sql`, `)})` : sql`false`
    })
  )`;
  const rows = await cardQuery(sql`${a.id} <> ${articleId}`)
    .orderBy(desc(score), desc(a.publishedAt))
    .limit(limit);
  return toCards(rows);
}

/* ------------------------------------------------------------------ */

export type CategorySummary = CategoryRef & { description: string; count: number };

export async function getCategories(): Promise<CategorySummary[]> {
  "use cache";
  tagAll();
  const rows = await db()
    .select({
      id: schema.categories.id,
      name: schema.categories.name,
      slug: schema.categories.slug,
      description: schema.categories.description,
      count: sql<number>`(select count(*)::int from articles x where x.category_id = "categories"."id"
        and x.status in ('published','scheduled') and x.published_at <= now())`,
    })
    .from(schema.categories)
    .orderBy(asc(schema.categories.position), asc(schema.categories.name));
  return rows;
}

export async function getCategoryPage(slug: string, page: number) {
  "use cache";
  tagAll();
  const [category] = await db().select().from(schema.categories).where(eq(schema.categories.slug, slug)).limit(1);
  if (!category) return null;
  const where = eq(a.categoryId, category.id);
  const [rows, [{ total }]] = await Promise.all([
    cardQuery(where).orderBy(desc(a.publishedAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db().select({ total: count() }).from(a).where(and(publicArticleWhere(), where)),
  ]);
  return {
    category: { id: category.id, name: category.name, slug: category.slug, description: category.description },
    articles: await toCards(rows),
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getTagPage(slug: string, page: number) {
  "use cache";
  tagAll();
  const [tag] = await db().select().from(schema.tags).where(eq(schema.tags.slug, slug)).limit(1);
  if (!tag) return null;
  const where = sql`exists (select 1 from article_tags t where t.article_id = ${a.id} and t.tag_id = ${tag.id})`;
  const [rows, [{ total }]] = await Promise.all([
    cardQuery(where).orderBy(desc(a.publishedAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db().select({ total: count() }).from(a).where(and(publicArticleWhere(), where)),
  ]);
  return {
    tag: { id: tag.id, name: tag.name, slug: tag.slug, description: tag.description },
    articles: await toCards(rows),
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getPopularTags(limit = 24) {
  "use cache";
  tagAll();
  return db()
    .select({
      id: schema.tags.id,
      name: schema.tags.name,
      slug: schema.tags.slug,
      count: sql<number>`count(*)::int`,
    })
    .from(schema.tags)
    .innerJoin(schema.articleTags, eq(schema.articleTags.tagId, schema.tags.id))
    .innerJoin(a, eq(a.id, schema.articleTags.articleId))
    .where(publicArticleWhere())
    .groupBy(schema.tags.id)
    .orderBy(desc(sql`count(*)`), asc(schema.tags.name))
    .limit(limit);
}

/* ------------------------------------------------------------------ */

const ARCHIVE_PAGE_SIZE = 40;

export async function getArchivePage(page: number, categorySlug?: string) {
  "use cache";
  tagAll();
  const category = categorySlug
    ? (await db().select().from(schema.categories).where(eq(schema.categories.slug, categorySlug)).limit(1))[0]
    : undefined;
  const where = category ? eq(a.categoryId, category.id) : undefined;
  const [rows, [{ total }]] = await Promise.all([
    cardQuery(where).orderBy(desc(a.publishedAt)).limit(ARCHIVE_PAGE_SIZE).offset((page - 1) * ARCHIVE_PAGE_SIZE),
    db().select({ total: count() }).from(a).where(and(publicArticleWhere(), where)),
  ]);
  return {
    articles: await toCards(rows),
    total,
    pages: Math.max(1, Math.ceil(total / ARCHIVE_PAGE_SIZE)),
    category: category ? { name: category.name, slug: category.slug } : null,
  };
}

export async function searchArticles(query: string, page: number) {
  "use cache";
  tagAll();
  const q = query.trim().slice(0, 120);
  if (q.length < 2) return { articles: [] as ArticleCard[], total: 0, pages: 1 };
  const tsq = sql`websearch_to_tsquery('english', ${q})`;
  const like = `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
  const match = sql`(${a.searchVector} @@ ${tsq} or ${a.title} ilike ${like} or ${a.excerpt} ilike ${like})`;
  const rank = sql`ts_rank_cd(${a.searchVector}, ${tsq}) + (case when ${a.title} ilike ${like} then 1 else 0 end)`;
  const [rows, [{ total }]] = await Promise.all([
    cardQuery(match)
      .orderBy(desc(rank), desc(a.publishedAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db().select({ total: count() }).from(a).where(and(publicArticleWhere(), match)),
  ]);
  return { articles: await toCards(rows), total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/* ------------------------------------------------------------------ */

export async function getHomepageSections(): Promise<HomepageSection[]> {
  "use cache";
  cacheLife("editorial");
  cacheTag(TAGS.homepage);
  const rows = await db().select().from(schema.homepageSections).orderBy(asc(schema.homepageSections.position));
  if (!rows.length) {
    return DEFAULT_SECTIONS.map((s, i) => ({ id: `default-${i}`, ...s, enabled: true, position: i }));
  }
  return rows
    .filter((r) => r.enabled && isSectionType(r.type))
    .map((r) => ({ id: r.id, type: r.type as HomepageSection["type"], title: r.title, enabled: r.enabled, position: r.position, config: r.config }));
}

/** Slugs for static generation, the sitemap and the feed. */
export async function getAllPublicArticles(limit = 5000) {
  "use cache";
  tagAll();
  return db()
    .select({ slug: a.slug, publishedAt: a.publishedAt, revisedAt: a.revisedAt, updatedAt: a.updatedAt })
    .from(a)
    .where(publicArticleWhere())
    .orderBy(desc(a.publishedAt))
    .limit(limit)
    .then((rows) =>
      rows.map((r) => ({
        slug: r.slug,
        publishedAt: (r.publishedAt ?? r.updatedAt).toISOString(),
        modifiedAt: (r.revisedAt ?? r.publishedAt ?? r.updatedAt).toISOString(),
      })),
    );
}

/** Public articles for the sitemap: the same as getAllPublicArticles, minus samples. */
export async function getIndexableArticles(limit = 5000) {
  "use cache";
  tagAll();
  return db()
    .select({ slug: a.slug, publishedAt: a.publishedAt, revisedAt: a.revisedAt, updatedAt: a.updatedAt })
    .from(a)
    .where(and(publicArticleWhere(), notSample()))
    .orderBy(desc(a.publishedAt))
    .limit(limit)
    .then((rows) =>
      rows.map((r) => ({
        slug: r.slug,
        publishedAt: (r.publishedAt ?? r.updatedAt).toISOString(),
        modifiedAt: (r.revisedAt ?? r.publishedAt ?? r.updatedAt).toISOString(),
      })),
    );
}

export async function getFeedItems(limit = 30) {
  "use cache";
  tagAll();
  const rows = await db()
    .select({
      title: a.title,
      slug: a.slug,
      excerpt: a.excerpt,
      contentText: a.contentText,
      publishedAt: a.publishedAt,
      revisedAt: a.revisedAt,
      categoryName: schema.categories.name,
    })
    .from(a)
    .leftJoin(schema.categories, eq(schema.categories.id, a.categoryId))
    .where(and(publicArticleWhere(), notSample()))
    .orderBy(desc(a.publishedAt))
    .limit(limit);
  return rows.map((r) => ({
    ...r,
    publishedAt: (r.publishedAt ?? new Date(0)).toISOString(),
    revisedAt: r.revisedAt?.toISOString() ?? null,
  }));
}

export async function getMedia(id: string | null): Promise<MediaItem | null> {
  "use cache";
  cacheLife("editorial");
  cacheTag(TAGS.media);
  if (!id) return null;
  return (await getMediaByIds([id])).get(id) ?? null;
}
