import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { recentActivity } from "../activity";
import type { ArticleStatus } from "../articles/schema";
import { articleStatusCounts } from "../articles/service";

/**
 * Read models for the CMS dashboard. Every number comes straight from the
 * database; analytics tables hold daily aggregates (see `db/schema.ts`), and
 * "today" is the current UTC date so it lines up with the ingestion buckets.
 */

const TODAY = sql`(now() at time zone 'utc')::date`;

export type DailyPoint = { day: string; views: number };

export type DashboardStats = {
  counts: Record<ArticleStatus | "all", number>;
  /** All-time article views (sum of article_views_daily). */
  articleViewsAllTime: number;
  /** Site-wide page views in the last 30 days (including today) and the 30 days before. */
  pageViews30: number;
  pageViewsPrev30: number;
  /** Daily page views for the last 30 days, missing days filled with 0. */
  series: DailyPoint[];
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const [counts, allTime, window, series] = await Promise.all([
    articleStatusCounts(),
    db().execute<{ total: number }>(sql`select coalesce(sum(views), 0)::int as total from article_views_daily`),
    db().execute<{ current: number; previous: number }>(sql`
      select
        coalesce(sum(views) filter (where day > ${TODAY} - 30), 0)::int as current,
        coalesce(sum(views) filter (where day <= ${TODAY} - 30), 0)::int as previous
      from site_views_daily
      where day > ${TODAY} - 60 and day <= ${TODAY}`),
    dailySiteViews(30),
  ]);
  return {
    counts,
    articleViewsAllTime: allTime.rows[0]?.total ?? 0,
    pageViews30: window.rows[0]?.current ?? 0,
    pageViewsPrev30: window.rows[0]?.previous ?? 0,
    series,
  };
}

/** Daily site-wide page views for the last `days` days (oldest first), zero-filled. */
export async function dailySiteViews(days: number): Promise<DailyPoint[]> {
  const res = await db().execute<DailyPoint>(sql`
    with days as (
      select generate_series(${TODAY} - (${days}::int - 1), ${TODAY}, interval '1 day')::date as day
    )
    select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(sum(s.views), 0)::int as views
    from days d
    left join site_views_daily s on s.day = d.day
    group by d.day
    order by d.day`);
  return res.rows;
}

export type MostReadRow = { id: string; title: string; status: ArticleStatus; views: number };

/** Top articles by views over the last `days` days. */
export async function getMostRead(days = 30, limit = 5): Promise<MostReadRow[]> {
  const views = sql<number>`sum(${schema.articleViewsDaily.views})::int`;
  return db()
    .select({
      id: schema.articles.id,
      title: schema.articles.title,
      status: schema.articles.status,
      views,
    })
    .from(schema.articleViewsDaily)
    .innerJoin(schema.articles, eq(schema.articles.id, schema.articleViewsDaily.articleId))
    .where(sql`${schema.articleViewsDaily.day} > ${TODAY} - ${days}::int`)
    .groupBy(schema.articles.id)
    .having(sql`sum(${schema.articleViewsDaily.views}) > 0`)
    .orderBy(desc(views), schema.articles.title)
    .limit(limit);
}

export type ScheduledRow = { id: string; title: string; publishedAt: string; isDue: boolean };

/** Scheduled articles, soonest first. `isDue` = its time has passed (it is already visible to readers). */
export async function getUpcomingScheduled(limit = 5): Promise<ScheduledRow[]> {
  const rows = await db()
    .select({
      id: schema.articles.id,
      title: schema.articles.title,
      publishedAt: schema.articles.publishedAt,
      isDue: sql<boolean>`${schema.articles.publishedAt} <= now()`,
    })
    .from(schema.articles)
    .where(and(eq(schema.articles.status, "scheduled"), sql`${schema.articles.publishedAt} is not null`))
    .orderBy(schema.articles.publishedAt)
    .limit(limit);
  return rows.map((r) => ({ ...r, publishedAt: r.publishedAt!.toISOString() }));
}

export type RecentlyEditedRow = {
  id: string;
  title: string;
  status: ArticleStatus;
  updatedAt: string;
  hasPendingChanges: boolean;
};

export async function getRecentlyEdited(limit = 6): Promise<RecentlyEditedRow[]> {
  const rows = await db()
    .select({
      id: schema.articles.id,
      title: schema.articles.title,
      status: schema.articles.status,
      updatedAt: schema.articles.updatedAt,
      hasPendingChanges: sql<boolean>`${schema.articles.workingCopy} is not null`,
    })
    .from(schema.articles)
    .orderBy(desc(schema.articles.updatedAt))
    .limit(limit);
  return rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }));
}

export type ActivityRow = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
  userName: string | null;
};

/** Recent editorial activity (sign-ins are left out: they are not publishing events). */
export async function getEditorialActivity(limit = 8): Promise<ActivityRow[]> {
  const rows = await recentActivity(limit * 3);
  return rows
    .filter((r) => !r.action.startsWith("auth."))
    .slice(0, limit)
    .map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/** Ready images that have no alt text yet. */
export async function countMediaMissingAlt(): Promise<number> {
  const [row] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.media)
    .where(and(eq(schema.media.status, "ready"), sql`btrim(${schema.media.alt}) = ''`));
  return row?.n ?? 0;
}
