import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { ArticleStatus } from "../articles/schema";
import { dailySiteViews, type DailyPoint } from "./dashboard";

/**
 * Read models for /admin/analytics. Analytics are cookieless daily
 * aggregates (no visitor-level rows exist), so every query here is a sum
 * over `*_daily` tables. Ranges are whole UTC days ending today.
 */

export const RANGES = [7, 30, 90, 365] as const;
export type RangeDays = (typeof RANGES)[number];

export function parseRange(value: unknown): RangeDays {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return (RANGES as readonly number[]).includes(n) ? (n as RangeDays) : 30;
}

export const PATH_GROUPS = ["home", "article", "category", "tag", "archive", "search", "about", "other"] as const;
export type PathGroup = (typeof PATH_GROUPS)[number];

const TODAY = sql`(now() at time zone 'utc')::date`;

type Pair = { current: number; previous: number };

export type AnalyticsTotals = {
  pageViews: Pair;
  articleViews: Pair;
  /** Distinct articles with at least one view. */
  articlesRead: Pair;
  /** Views that arrived with a referring host. */
  referred: Pair;
  /** First day any page view was recorded (null = nothing yet). */
  firstDay: string | null;
};

function windowSum(table: "site_views_daily" | "article_views_daily" | "referrers_daily", range: number) {
  return sql`
    select
      coalesce(sum(views) filter (where day > ${TODAY} - ${range}::int), 0)::int as current,
      coalesce(sum(views) filter (where day <= ${TODAY} - ${range}::int), 0)::int as previous
    from ${sql.raw(table)}
    where day > ${TODAY} - ${range * 2}::int and day <= ${TODAY}`;
}

export async function getAnalyticsTotals(range: RangeDays): Promise<AnalyticsTotals> {
  const [pages, articles, read, referred, first] = await Promise.all([
    db().execute<Pair>(windowSum("site_views_daily", range)),
    db().execute<Pair>(windowSum("article_views_daily", range)),
    db().execute<Pair>(sql`
      select
        count(distinct article_id) filter (where day > ${TODAY} - ${range}::int)::int as current,
        count(distinct article_id) filter (where day <= ${TODAY} - ${range}::int)::int as previous
      from article_views_daily
      where views > 0 and day > ${TODAY} - ${range * 2}::int and day <= ${TODAY}`),
    db().execute<Pair>(windowSum("referrers_daily", range)),
    db().execute<{ first: string | null }>(sql`select to_char(min(day), 'YYYY-MM-DD') as first from site_views_daily`),
  ]);
  const pick = (r: { rows: Pair[] }): Pair => r.rows[0] ?? { current: 0, previous: 0 };
  return {
    pageViews: pick(pages),
    articleViews: pick(articles),
    articlesRead: pick(read),
    referred: pick(referred),
    firstDay: first.rows[0]?.first ?? null,
  };
}

export function getDailyViews(range: RangeDays): Promise<DailyPoint[]> {
  return dailySiteViews(range);
}

export type GroupRow = { group: string; views: number };

/** Page views by coarse page group. Every known group is listed (zeros included), then any unknown ones. */
export async function getViewsByGroup(range: RangeDays): Promise<GroupRow[]> {
  const res = await db().execute<GroupRow>(sql`
    select path_group as "group", sum(views)::int as views
    from site_views_daily
    where day > ${TODAY} - ${range}::int and day <= ${TODAY}
    group by path_group`);
  const byGroup = new Map(res.rows.map((r) => [r.group, r.views]));
  const rows: GroupRow[] = PATH_GROUPS.map((g) => ({ group: g, views: byGroup.get(g) ?? 0 }));
  for (const r of res.rows) if (!(PATH_GROUPS as readonly string[]).includes(r.group)) rows.push(r);
  return rows.sort((a, b) => b.views - a.views);
}

export type TopArticleRow = {
  id: string;
  title: string;
  status: ArticleStatus;
  publishedAt: string | null;
  views: number;
  allTime: number;
};

export async function getTopArticles(range: RangeDays, limit = 10): Promise<TopArticleRow[]> {
  const res = await db().execute<TopArticleRow>(sql`
    with r as (
      select article_id, sum(views)::int as views
      from article_views_daily
      where day > ${TODAY} - ${range}::int and day <= ${TODAY}
      group by article_id
      having sum(views) > 0
    )
    select
      a.id,
      a.title,
      a.status,
      to_char(a.published_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "publishedAt",
      r.views,
      (select coalesce(sum(x.views), 0)::int from article_views_daily x where x.article_id = a.id) as "allTime"
    from r
    join articles a on a.id = r.article_id
    order by r.views desc, a.title
    limit ${limit}::int`);
  return res.rows;
}

export type CategoryViewsRow = { id: string | null; name: string; views: number; articles: number };

/** Article views in range grouped by the article's category (null = uncategorised). */
export async function getPopularCategories(range: RangeDays, limit = 8): Promise<CategoryViewsRow[]> {
  const res = await db().execute<CategoryViewsRow>(sql`
    select c.id, coalesce(c.name, 'Uncategorised') as name, sum(v.views)::int as views, count(distinct a.id)::int as articles
    from article_views_daily v
    join articles a on a.id = v.article_id
    left join categories c on c.id = a.category_id
    where v.day > ${TODAY} - ${range}::int and v.day <= ${TODAY}
    group by c.id, c.name
    having sum(v.views) > 0
    order by views desc, name
    limit ${limit}::int`);
  return res.rows;
}

export type ReferrerRow = { host: string; views: number };

export async function getTopReferrers(range: RangeDays, limit = 10): Promise<ReferrerRow[]> {
  const res = await db().execute<ReferrerRow>(sql`
    select host, sum(views)::int as views
    from referrers_daily
    where day > ${TODAY} - ${range}::int and day <= ${TODAY}
    group by host
    having sum(views) > 0
    order by views desc, host
    limit ${limit}::int`);
  return res.rows;
}

export type WeekRow = { week: string; count: number };

/**
 * Articles that went live per ISO week (Monday start, UTC) for the last
 * `weeks` weeks including the current one. Counts articles that are
 * currently public (published, or scheduled and already due).
 */
export async function getPublishingActivity(weeks = 12): Promise<WeekRow[]> {
  const res = await db().execute<WeekRow>(sql`
    with weeks as (
      select generate_series(
        date_trunc('week', now() at time zone 'utc') - (${weeks - 1}::int * interval '1 week'),
        date_trunc('week', now() at time zone 'utc'),
        interval '1 week'
      ) as wk
    )
    select to_char(w.wk, 'YYYY-MM-DD') as week, count(a.id)::int as count
    from weeks w
    left join articles a
      on a.status in ('published', 'scheduled')
      and a.published_at <= now()
      and date_trunc('week', a.published_at at time zone 'utc') = w.wk
    group by w.wk
    order by w.wk`);
  return res.rows;
}
