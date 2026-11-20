import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, isNotNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { db, schema, type Database } from "@/db";
import type { ArticleWorkingCopy } from "@/db/schema";
import { normalizeDoc } from "../content/sanitize";
import { countWords, EMPTY_DOC, extractText, readingMinutes } from "../content/text";
import { slugify } from "../slug";
import { logActivity } from "../activity";
import {
  editorStateSchema,
  type ArticleStatus,
  type EditorArticle,
  type EditorState,
  type RevisionSummary,
  type SaveResult,
} from "./schema";

/**
 * Article lifecycle.
 *
 *  - Drafts (and archived articles) are edited in place: saves write the row.
 *  - Published and scheduled articles are "committed". Saves go to
 *    `working_copy`, so readers never see half-finished edits; publishing
 *    ("Update") applies the working copy to the live columns.
 *  - Every editor write carries the `version` it was based on. A write based
 *    on an old version is rejected (409-style "conflict"), so a slow or
 *    out-of-order autosave can never overwrite newer content.
 *  - Revisions are snapshots: on manual save, publish/update, restore, and
 *    at most every 10 minutes during autosave.
 */

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Row = typeof schema.articles.$inferSelect;

const AUTOSAVE_REVISION_INTERVAL_MS = 10 * 60 * 1000;
const MAX_AUTOSAVE_REVISIONS = 50;

/** SQL condition for "visible to readers right now". Scheduled posts go live at publishedAt even before the cron runs. */
export function publicArticleWhere(): SQL {
  return and(
    inArray(schema.articles.status, ["published", "scheduled"]),
    isNotNull(schema.articles.publishedAt),
    lte(schema.articles.publishedAt, sql`now()`),
  ) as SQL;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function liveState(row: Row, tagIds: string[]): EditorState {
  return {
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    content: row.content ?? EMPTY_DOC,
    coverImageId: row.coverImageId,
    categoryId: row.categoryId,
    tagIds,
    layout: row.layout,
    showToc: row.showToc,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    ogImageId: row.ogImageId,
    canonicalUrl: row.canonicalUrl,
    featured: row.featured,
  };
}

function fromWorkingCopy(wc: ArticleWorkingCopy): EditorState {
  const { savedAt: _savedAt, ...state } = wc;
  return editorStateSchema.parse(state);
}

async function tagIdsFor(tx: Tx | Database, articleId: string): Promise<string[]> {
  const rows = await tx
    .select({ tagId: schema.articleTags.tagId })
    .from(schema.articleTags)
    .where(eq(schema.articleTags.articleId, articleId));
  return rows.map((r) => r.tagId);
}

async function toEditorArticle(tx: Tx | Database, row: Row): Promise<EditorArticle> {
  const tagIds = await tagIdsFor(tx, row.id);
  return {
    id: row.id,
    status: row.status,
    version: row.version,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    revisedAt: row.revisedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    hasPendingChanges: !!row.workingCopy,
    liveSlug: row.slug,
    state: row.workingCopy ? fromWorkingCopy(row.workingCopy) : liveState(row, tagIds),
  };
}

function isCommitted(status: ArticleStatus) {
  return status === "published" || status === "scheduled";
}

/** Returns a slug unique across articles and other articles' old slugs (appends -2, -3, …). */
async function uniqueSlug(tx: Tx | Database, articleId: string | null, desired: string, title: string): Promise<string> {
  const base = slugify(desired) || slugify(title) || "untitled";
  for (let i = 1; i < 200; i++) {
    const candidate = i === 1 ? base : `${base.slice(0, 75)}-${i}`;
    const [taken] = await tx
      .select({ id: schema.articles.id })
      .from(schema.articles)
      .where(
        articleId
          ? and(eq(schema.articles.slug, candidate), ne(schema.articles.id, articleId))
          : eq(schema.articles.slug, candidate),
      )
      .limit(1);
    if (taken) continue;
    const [history] = await tx
      .select({ articleId: schema.articleSlugHistory.articleId })
      .from(schema.articleSlugHistory)
      .where(eq(schema.articleSlugHistory.slug, candidate))
      .limit(1);
    if (history && history.articleId !== articleId) continue;
    return candidate;
  }
  return `${base.slice(0, 60)}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Drops references to categories, tags and media that no longer exist. */
async function sanitizeRefs(tx: Tx, state: EditorState): Promise<EditorState> {
  const mediaIds = [state.coverImageId, state.ogImageId].filter((v): v is string => !!v);
  // Sequential on purpose: a transaction holds a single connection.
  const cats = state.categoryId
    ? await tx.select({ id: schema.categories.id }).from(schema.categories).where(eq(schema.categories.id, state.categoryId))
    : [];
  const tagRows = state.tagIds.length
    ? await tx.select({ id: schema.tags.id }).from(schema.tags).where(inArray(schema.tags.id, state.tagIds))
    : [];
  const mediaRows = mediaIds.length
    ? await tx
        .select({ id: schema.media.id })
        .from(schema.media)
        .where(and(inArray(schema.media.id, mediaIds), eq(schema.media.status, "ready")))
    : [];
  const validTags = new Set(tagRows.map((t) => t.id));
  const validMedia = new Set(mediaRows.map((m) => m.id));
  return {
    ...state,
    categoryId: cats.length ? state.categoryId : null,
    tagIds: [...new Set(state.tagIds)].filter((id) => validTags.has(id)),
    coverImageId: state.coverImageId && validMedia.has(state.coverImageId) ? state.coverImageId : null,
    ogImageId: state.ogImageId && validMedia.has(state.ogImageId) ? state.ogImageId : null,
  };
}

/** Validates and normalises an incoming editor state (content is sanitised here). */
async function prepareState(
  tx: Tx,
  articleId: string,
  input: unknown,
): Promise<{ ok: true; state: EditorState } | { ok: false; error: string }> {
  const parsed = editorStateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid article data." };
  const state = await sanitizeRefs(tx, { ...parsed.data, content: normalizeDoc(parsed.data.content) });
  state.slug = await uniqueSlug(tx, articleId, state.slug, state.title);
  state.title = state.title.trim();
  state.excerpt = state.excerpt.trim();
  return { ok: true, state };
}

async function writeLive(tx: Tx, id: string, state: EditorState) {
  const text = extractText(state.content);
  const words = countWords(text);
  await tx
    .update(schema.articles)
    .set({
      title: state.title,
      slug: state.slug,
      excerpt: state.excerpt,
      content: state.content,
      contentText: text,
      wordCount: words,
      readingMinutes: readingMinutes(state.content, words),
      coverImageId: state.coverImageId,
      categoryId: state.categoryId,
      layout: state.layout,
      showToc: state.showToc,
      seoTitle: state.seoTitle,
      seoDescription: state.seoDescription,
      ogImageId: state.ogImageId,
      canonicalUrl: state.canonicalUrl,
      featured: state.featured,
    })
    .where(eq(schema.articles.id, id));
  await tx.delete(schema.articleTags).where(eq(schema.articleTags.articleId, id));
  if (state.tagIds.length) {
    await tx.insert(schema.articleTags).values(state.tagIds.map((tagId) => ({ articleId: id, tagId })));
  }
}

async function addRevision(
  tx: Tx,
  articleId: string,
  state: EditorState,
  reason: RevisionSummary["reason"],
  userId: string | null,
) {
  await tx.insert(schema.articleRevisions).values({
    articleId,
    reason,
    title: state.title || "Untitled",
    wordCount: countWords(extractText(state.content)),
    snapshot: state,
    createdById: userId,
  });
  if (reason === "autosave") {
    // Keep the most recent autosave revisions only; manual/publish revisions are kept forever.
    await tx.execute(sql`
      DELETE FROM article_revisions WHERE id IN (
        SELECT id FROM article_revisions
        WHERE article_id = ${articleId} AND reason = 'autosave'
        ORDER BY created_at DESC OFFSET ${MAX_AUTOSAVE_REVISIONS}
      )`);
  }
}

async function lockRow(tx: Tx, id: string): Promise<Row | undefined> {
  const [row] = await tx.select().from(schema.articles).where(eq(schema.articles.id, id)).for("update");
  return row;
}

async function conflict(tx: Tx, row: Row): Promise<SaveResult> {
  return {
    ok: false,
    code: "conflict",
    error: "This article was changed somewhere else (another tab or device). Reload to get the latest version.",
    current: await toEditorArticle(tx, row),
  };
}

/* ------------------------------------------------------------------ */
/*  Reads                                                              */
/* ------------------------------------------------------------------ */

export async function getEditorArticle(id: string): Promise<EditorArticle | null> {
  const row = await db().query.articles.findFirst({ where: eq(schema.articles.id, id) });
  return row ? toEditorArticle(db(), row) : null;
}

export async function listRevisions(articleId: string): Promise<RevisionSummary[]> {
  const rows = await db()
    .select({
      id: schema.articleRevisions.id,
      reason: schema.articleRevisions.reason,
      title: schema.articleRevisions.title,
      wordCount: schema.articleRevisions.wordCount,
      createdAt: schema.articleRevisions.createdAt,
      createdBy: schema.users.name,
    })
    .from(schema.articleRevisions)
    .leftJoin(schema.users, eq(schema.users.id, schema.articleRevisions.createdById))
    .where(eq(schema.articleRevisions.articleId, articleId))
    .orderBy(desc(schema.articleRevisions.createdAt))
    .limit(200);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function getRevision(articleId: string, revisionId: string) {
  const row = await db().query.articleRevisions.findFirst({
    where: and(eq(schema.articleRevisions.id, revisionId), eq(schema.articleRevisions.articleId, articleId)),
  });
  if (!row) return null;
  return {
    id: row.id,
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
    state: editorStateSchema.parse(row.snapshot),
  };
}

export type AdminArticleRow = {
  id: string;
  title: string;
  slug: string;
  status: ArticleStatus;
  featured: boolean;
  hasPendingChanges: boolean;
  publishedAt: string | null;
  updatedAt: string;
  createdAt: string;
  wordCount: number;
  categoryName: string | null;
  views: number;
};

export type AdminArticleFilter = {
  status?: ArticleStatus | "all";
  q?: string;
  categoryId?: string;
  featured?: boolean;
  page?: number;
  pageSize?: number;
  sort?: "updated" | "published" | "title" | "views";
};

export async function listAdminArticles(filter: AdminArticleFilter = {}) {
  const pageSize = Math.min(Math.max(filter.pageSize ?? 25, 1), 100);
  const page = Math.max(filter.page ?? 1, 1);
  const q = filter.q?.trim();
  const where = and(
    filter.status && filter.status !== "all" ? eq(schema.articles.status, filter.status) : undefined,
    filter.categoryId ? eq(schema.articles.categoryId, filter.categoryId) : undefined,
    filter.featured ? eq(schema.articles.featured, true) : undefined,
    q ? or(ilike(schema.articles.title, `%${q}%`), ilike(schema.articles.excerpt, `%${q}%`), ilike(schema.articles.slug, `%${q}%`)) : undefined,
  );
  const views = sql<number>`coalesce((select sum(v.views) from article_views_daily v where v.article_id = "articles"."id"), 0)::int`;
  const order =
    filter.sort === "title"
      ? [asc(schema.articles.title)]
      : filter.sort === "published"
        ? [sql`${schema.articles.publishedAt} desc nulls last`]
        : filter.sort === "views"
          ? [sql`${views} desc`]
          : [desc(schema.articles.updatedAt)];

  const [rows, [{ total }]] = await Promise.all([
    db()
      .select({
        id: schema.articles.id,
        title: schema.articles.title,
        slug: schema.articles.slug,
        status: schema.articles.status,
        featured: schema.articles.featured,
        workingCopy: sql<boolean>`${schema.articles.workingCopy} is not null`,
        publishedAt: schema.articles.publishedAt,
        updatedAt: schema.articles.updatedAt,
        createdAt: schema.articles.createdAt,
        wordCount: schema.articles.wordCount,
        categoryName: schema.categories.name,
        views,
      })
      .from(schema.articles)
      .leftJoin(schema.categories, eq(schema.categories.id, schema.articles.categoryId))
      .where(where)
      .orderBy(...order)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db().select({ total: count() }).from(schema.articles).where(where),
  ]);

  const items: AdminArticleRow[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    slug: r.slug,
    status: r.status,
    featured: r.featured,
    hasPendingChanges: r.workingCopy,
    publishedAt: r.publishedAt?.toISOString() ?? null,
    updatedAt: r.updatedAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
    wordCount: r.wordCount,
    categoryName: r.categoryName,
    views: r.views,
  }));
  return { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function articleStatusCounts(): Promise<Record<ArticleStatus | "all", number>> {
  const rows = await db()
    .select({ status: schema.articles.status, n: count() })
    .from(schema.articles)
    .groupBy(schema.articles.status);
  const out = { all: 0, draft: 0, scheduled: 0, published: 0, archived: 0 };
  for (const r of rows) {
    out[r.status] = r.n;
    out.all += r.n;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  Writes                                                             */
/* ------------------------------------------------------------------ */

export async function createArticle(userId: string, init: Partial<EditorState> = {}): Promise<string> {
  return db().transaction(async (tx) => {
    const title = init.title?.trim() ?? "";
    const slug = await uniqueSlug(tx, null, init.slug || (title ? title : `untitled-${crypto.randomUUID().slice(0, 6)}`), title);
    const content = normalizeDoc(init.content ?? EMPTY_DOC);
    const text = extractText(content);
    const [row] = await tx
      .insert(schema.articles)
      .values({
        title,
        slug,
        excerpt: init.excerpt ?? "",
        content,
        contentText: text,
        wordCount: countWords(text),
        categoryId: init.categoryId ?? null,
        authorId: userId,
        status: "draft",
      })
      .returning({ id: schema.articles.id });
    await logActivity({
      userId,
      action: "article.created",
      entityType: "article",
      entityId: row.id,
      summary: `Started “${title || "Untitled"}”`,
    });
    return row.id;
  });
}

export async function saveArticle(input: {
  id: string;
  baseVersion: number;
  state: unknown;
  reason: "autosave" | "manual";
  userId: string;
}): Promise<SaveResult> {
  return db().transaction(async (tx) => {
    const row = await lockRow(tx, input.id);
    if (!row) return { ok: false, code: "not_found", error: "This article no longer exists." };
    if (row.version !== input.baseVersion) return conflict(tx, row);

    const prepared = await prepareState(tx, row.id, input.state);
    if (!prepared.ok) return { ok: false, code: "invalid", error: prepared.error };
    const state = prepared.state;
    const savedAt = new Date();

    if (isCommitted(row.status)) {
      await tx
        .update(schema.articles)
        .set({ workingCopy: { ...state, savedAt: savedAt.toISOString() }, version: row.version + 1 })
        .where(eq(schema.articles.id, row.id));
    } else {
      await writeLive(tx, row.id, state);
      await tx
        .update(schema.articles)
        .set({ workingCopy: null, version: row.version + 1 })
        .where(eq(schema.articles.id, row.id));
    }

    let addRev = input.reason === "manual";
    if (!addRev) {
      const [last] = await tx
        .select({ createdAt: schema.articleRevisions.createdAt })
        .from(schema.articleRevisions)
        .where(eq(schema.articleRevisions.articleId, row.id))
        .orderBy(desc(schema.articleRevisions.createdAt))
        .limit(1);
      addRev = !last || savedAt.getTime() - last.createdAt.getTime() > AUTOSAVE_REVISION_INTERVAL_MS;
    }
    if (addRev) await addRevision(tx, row.id, state, input.reason, input.userId);

    return { ok: true, version: row.version + 1, savedAt: savedAt.toISOString(), slug: state.slug };
  });
}

export type PublishOutcome = SaveResult & { status?: ArticleStatus; publishedAt?: string | null; slug?: string; previousSlug?: string };

/**
 * Publishes (or schedules, or updates) an article. If `state` is given it is
 * saved first in the same transaction. `publishAt`:
 *   - undefined: keep the existing publish date for a live article, else now
 *   - "now": publish immediately by the server's clock (e.g. "Publish now" on a scheduled post)
 *   - ISO date in the future: schedule
 *   - ISO date in the past: publish, back-dated
 */
export async function publishArticle(input: {
  id: string;
  baseVersion: number;
  state?: unknown;
  /** "now" or an ISO date; see above. */
  publishAt?: string | null;
  userId: string;
}): Promise<PublishOutcome> {
  return db().transaction(async (tx) => {
    const row = await lockRow(tx, input.id);
    if (!row) return { ok: false, code: "not_found", error: "This article no longer exists." };
    if (row.version !== input.baseVersion) return conflict(tx, row);

    const source =
      input.state !== undefined
        ? input.state
        : row.workingCopy
          ? fromWorkingCopy(row.workingCopy)
          : liveState(row, await tagIdsFor(tx, row.id));
    const prepared = await prepareState(tx, row.id, source);
    if (!prepared.ok) return { ok: false, code: "invalid", error: prepared.error };
    const state = prepared.state;
    if (!state.title) return { ok: false, code: "invalid", error: "Add a title before publishing." };
    if (!extractText(state.content).trim() && !state.coverImageId)
      return { ok: false, code: "invalid", error: "This article is empty. Write something before publishing." };

    const now = new Date();
    let at: Date;
    if (input.publishAt === "now") {
      at = now;
    } else if (input.publishAt) {
      at = new Date(input.publishAt);
      if (Number.isNaN(at.getTime())) return { ok: false, code: "invalid", error: "Invalid publish date." };
    } else if (isCommitted(row.status) && row.publishedAt) {
      at = row.publishedAt;
    } else {
      at = now;
    }

    const wasLive = isCommitted(row.status) && !!row.publishedAt && row.publishedAt <= now;
    const status: ArticleStatus = at > now ? "scheduled" : "published";

    // Keep old URLs working when a live article's slug changes.
    if (wasLive && row.slug !== state.slug) {
      await tx
        .insert(schema.articleSlugHistory)
        .values({ slug: row.slug, articleId: row.id })
        .onConflictDoUpdate({ target: schema.articleSlugHistory.slug, set: { articleId: row.id } });
    }
    await tx.delete(schema.articleSlugHistory).where(eq(schema.articleSlugHistory.slug, state.slug));

    await writeLive(tx, row.id, state);
    await tx
      .update(schema.articles)
      .set({
        status,
        publishedAt: at,
        revisedAt: wasLive && status === "published" ? now : row.revisedAt,
        workingCopy: null,
        version: row.version + 1,
      })
      .where(eq(schema.articles.id, row.id));
    await addRevision(tx, row.id, state, wasLive ? "update" : "publish", input.userId);

    await logActivity({
      userId: input.userId,
      action: status === "scheduled" ? "article.scheduled" : wasLive ? "article.updated" : "article.published",
      entityType: "article",
      entityId: row.id,
      summary:
        status === "scheduled"
          ? `Scheduled “${state.title}” for ${at.toISOString()}`
          : wasLive
            ? `Updated “${state.title}”`
            : `Published “${state.title}”`,
    });

    return {
      ok: true,
      version: row.version + 1,
      savedAt: now.toISOString(),
      status,
      publishedAt: at.toISOString(),
      slug: state.slug,
      previousSlug: row.slug,
    };
  });
}

/** Moves an article out of public view (to draft or archive), folding any pending edits in. */
export async function withdrawArticle(input: { id: string; to: "draft" | "archived"; userId: string }) {
  return db().transaction(async (tx) => {
    const row = await lockRow(tx, input.id);
    if (!row) return null;
    if (row.workingCopy) {
      // Same checks as publishing: the pending slug may have been taken since it was
      // saved, and its category, tags or images may have been deleted.
      const prepared = await prepareState(tx, row.id, fromWorkingCopy(row.workingCopy));
      if (!prepared.ok) throw new Error(`Invalid pending edits on article ${row.id}: ${prepared.error}`);
      await writeLive(tx, row.id, prepared.state);
    }
    await tx
      .update(schema.articles)
      .set({
        status: input.to,
        publishedAt: input.to === "draft" ? null : row.publishedAt,
        workingCopy: null,
        version: row.version + 1,
      })
      .where(eq(schema.articles.id, row.id));
    await logActivity({
      userId: input.userId,
      action: input.to === "draft" ? "article.unpublished" : "article.archived",
      entityType: "article",
      entityId: row.id,
      summary: `${input.to === "draft" ? "Unpublished" : "Archived"} “${row.title || "Untitled"}”`,
    });
    return { slug: row.slug, wasPublic: isCommitted(row.status) };
  });
}

/** Archived → draft. */
export async function restoreArchived(id: string, userId: string) {
  const [row] = await db()
    .update(schema.articles)
    .set({ status: "draft", publishedAt: null, version: sql`${schema.articles.version} + 1` })
    .where(and(eq(schema.articles.id, id), eq(schema.articles.status, "archived")))
    .returning({ id: schema.articles.id, title: schema.articles.title });
  if (row)
    await logActivity({ userId, action: "article.restored", entityType: "article", entityId: id, summary: `Restored “${row.title}” to drafts` });
  return !!row;
}

export async function discardPendingChanges(id: string) {
  const [row] = await db()
    .update(schema.articles)
    .set({ workingCopy: null, version: sql`${schema.articles.version} + 1` })
    .where(eq(schema.articles.id, id))
    .returning({ id: schema.articles.id });
  return !!row;
}

export async function duplicateArticle(id: string, userId: string): Promise<string | null> {
  const source = await getEditorArticle(id);
  if (!source) return null;
  const newId = await db().transaction(async (tx) => {
    const title = `Copy of ${source.state.title || "Untitled"}`.slice(0, 300);
    const slug = await uniqueSlug(tx, null, `${source.state.slug}-copy`, title);
    const content = normalizeDoc(source.state.content);
    const text = extractText(content);
    const words = countWords(text);
    const { tagIds: _tagIds, ...fields } = source.state;
    const [row] = await tx
      .insert(schema.articles)
      .values({
        ...fields,
        title,
        slug,
        content,
        contentText: text,
        wordCount: words,
        readingMinutes: readingMinutes(content, words),
        featured: false,
        status: "draft",
        authorId: userId,
      })
      .returning({ id: schema.articles.id });
    if (source.state.tagIds.length)
      await tx.insert(schema.articleTags).values(source.state.tagIds.map((tagId) => ({ articleId: row.id, tagId })));
    return row.id;
  });
  await logActivity({
    userId,
    action: "article.duplicated",
    entityType: "article",
    entityId: newId,
    summary: `Duplicated “${source.state.title || "Untitled"}”`,
  });
  return newId;
}

export async function deleteArticle(id: string, userId: string) {
  const [row] = await db()
    .delete(schema.articles)
    .where(eq(schema.articles.id, id))
    .returning({ title: schema.articles.title, status: schema.articles.status, slug: schema.articles.slug });
  if (row)
    await logActivity({ userId, action: "article.deleted", entityType: "article", entityId: null, summary: `Deleted “${row.title || "Untitled"}”` });
  return row ?? null;
}

export async function setFeatured(id: string, featured: boolean) {
  return db().transaction(async (tx) => {
    const row = await lockRow(tx, id);
    if (!row) return false;
    await tx
      .update(schema.articles)
      .set({
        featured,
        workingCopy: row.workingCopy ? { ...row.workingCopy, featured } : null,
        version: row.version + 1,
      })
      .where(eq(schema.articles.id, id));
    return true;
  });
}

export async function restoreRevision(input: { id: string; revisionId: string; baseVersion: number; userId: string }): Promise<SaveResult> {
  const revision = await getRevision(input.id, input.revisionId);
  if (!revision) return { ok: false, code: "not_found", error: "Revision not found." };
  const current = await getEditorArticle(input.id);
  if (!current) return { ok: false, code: "not_found", error: "This article no longer exists." };
  if (current.version !== input.baseVersion) return { ok: false, code: "conflict", error: "The article changed. Reload and try again.", current };

  // Snapshot what is being replaced so a restore can itself be undone.
  await db().transaction((tx) => addRevision(tx, input.id, current.state, "manual", input.userId));
  const result = await saveArticle({ id: input.id, baseVersion: input.baseVersion, state: revision.state, reason: "manual", userId: input.userId });
  if (result.ok) {
    await db().transaction(async (tx) => {
      // Re-label the revision created by the save as a restore.
      await tx.execute(sql`
        UPDATE article_revisions SET reason = 'restore'
        WHERE id = (SELECT id FROM article_revisions WHERE article_id = ${input.id} ORDER BY created_at DESC LIMIT 1)`);
    });
  }
  return result;
}

/** Flips due scheduled articles to published. Returns the affected ids (for cache invalidation). */
export async function promoteDueScheduled(): Promise<{ id: string; title: string }[]> {
  return db()
    .update(schema.articles)
    .set({ status: "published" })
    .where(and(eq(schema.articles.status, "scheduled"), lte(schema.articles.publishedAt, sql`now()`)))
    .returning({ id: schema.articles.id, title: schema.articles.title });
}

/* ------------------------------------------------------------------ */
/*  Taxonomy helpers used by the editor                                */
/* ------------------------------------------------------------------ */

export async function listTaxonomy() {
  const [categories, tags] = await Promise.all([
    db()
      .select({ id: schema.categories.id, name: schema.categories.name, slug: schema.categories.slug })
      .from(schema.categories)
      .orderBy(asc(schema.categories.position), asc(schema.categories.name)),
    db()
      .select({ id: schema.tags.id, name: schema.tags.name, slug: schema.tags.slug })
      .from(schema.tags)
      .orderBy(asc(schema.tags.name)),
  ]);
  return { categories, tags };
}

/** Finds tags by name (case-insensitive), creating any that do not exist yet. */
export async function ensureTags(names: string[]) {
  const wanted = [...new Set(names.map((n) => n.trim().replace(/\s+/g, " ")).filter((n) => n && n.length <= 50))].slice(0, 20);
  const out: { id: string; name: string; slug: string }[] = [];
  for (const name of wanted) {
    const slug = slugify(name, 60);
    if (!slug) continue;
    const [existing] = await db().select().from(schema.tags).where(eq(schema.tags.slug, slug)).limit(1);
    if (existing) {
      out.push({ id: existing.id, name: existing.name, slug: existing.slug });
      continue;
    }
    const [created] = await db()
      .insert(schema.tags)
      .values({ name, slug })
      .onConflictDoUpdate({ target: schema.tags.slug, set: { slug } })
      .returning();
    out.push({ id: created.id, name: created.name, slug: created.slug });
  }
  return out;
}
