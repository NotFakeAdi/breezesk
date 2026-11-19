import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AreaChart } from "@/components/admin/charts/area-chart";
import { BarList } from "@/components/admin/charts/bar-list";
import { ColumnChart } from "@/components/admin/charts/column-chart";
import { cn, dayLabel, formatNumber, PATH_GROUP_LABELS } from "@/components/admin/format";
import { PendingIndicator, PendingLink, PendingNavigation, PendingRegion } from "@/components/admin/pending-navigation";
import { Bone, PanelSkeleton, StatStripSkeleton } from "@/components/admin/skeletons";
import { Delta, Stat, StatStrip } from "@/components/admin/stat";
import { Section } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { LocalTime } from "@/components/admin/time";
import { PageHeader } from "@/components/admin/ui";
import {
  getAnalyticsTotals,
  getDailyViews,
  getPopularCategories,
  getPublishingActivity,
  getTopArticles,
  getTopReferrers,
  getViewsByGroup,
  parseRange,
  RANGES,
  type RangeDays,
} from "@/lib/admin/analytics";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Analytics" };

const RANGE_LABELS: Record<RangeDays, { tab: string; long: string; period: string }> = {
  7: { tab: "7 days", long: "Last 7 days", period: "7 days" },
  30: { tab: "30 days", long: "Last 30 days", period: "30 days" },
  90: { tab: "90 days", long: "Last 90 days", period: "90 days" },
  365: { tab: "12 months", long: "Last 12 months", period: "12 months" },
};

export default function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Overview"
        title="Analytics"
        description="How many people read BreezeSK, what they read and where they came from."
      />
      <Suspense fallback={<AnalyticsSkeleton />}>
        <AnalyticsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-10" aria-hidden>
      <Bone className="h-9 w-80 max-w-full" />
      <StatStripSkeleton count={4} />
      <Bone className="h-64 w-full" />
      <div className="grid gap-12 lg:grid-cols-2">
        <PanelSkeleton lines={6} />
        <PanelSkeleton lines={6} />
      </div>
    </div>
  );
}

async function AnalyticsContent({ searchParams }: { searchParams: PageProps<"/admin/analytics">["searchParams"] }) {
  await requireAdminPage();
  const range = parseRange((await searchParams).range);
  const [totals, daily, groups, top, categories, referrers, weeks] = await Promise.all([
    getAnalyticsTotals(range),
    getDailyViews(range),
    getViewsByGroup(range),
    getTopArticles(range, 10),
    getPopularCategories(range, 8),
    getTopReferrers(range, 10),
    getPublishingActivity(12),
  ]);
  const label = RANGE_LABELS[range];
  const from = daily[0]?.day;
  const to = daily[daily.length - 1]?.day;
  const hasAnyData = totals.firstDay !== null;
  const groupTotal = groups.reduce((s, g) => s + g.views, 0);
  const categoryTotal = categories.reduce((s, c) => s + c.views, 0);

  return (
    <PendingNavigation>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Date range" className="flex border border-ink">
          {RANGES.map((r) => (
            <PendingLink
              key={r}
              href={r === 30 ? "/admin/analytics" : `/admin/analytics?range=${r}`}
              aria-current={r === range ? "page" : undefined}
              className={cn(
                "flex h-9 flex-1 items-center justify-center whitespace-nowrap border-l border-ink px-3.5 text-[0.8125rem] first:border-l-0 sm:flex-none",
                r === range ? "bg-ink text-paper" : "text-ink hover:bg-paper-2",
              )}
            >
              {RANGE_LABELS[r].tab}
            </PendingLink>
          ))}
        </nav>
        <p className="meta flex items-center gap-3">
          <PendingIndicator />
          {from && to ? (
            <span>
              {dayLabel(from, true)} – {dayLabel(to, true)} · UTC
            </span>
          ) : null}
        </p>
      </div>

      <PendingRegion className="mt-8 space-y-12">
        {!hasAnyData ? (
          <div className="border border-dashed border-rule-soft px-6 py-14 text-center">
            <p className="headline text-2xl">No readership data yet</p>
            <p className="mx-auto mt-2 max-w-lg text-sm text-muted">
              Page views are counted as soon as the public site receives visits. Check back once your first articles are out in the
              world — the charts below fill in day by day.
            </p>
          </div>
        ) : (
          <>
            <StatStrip cols={4}>
              <Stat
                label={`Page views · ${label.period}`}
                value={totals.pageViews.current}
                sub={<Delta current={totals.pageViews.current} previous={totals.pageViews.previous} period={label.period} />}
              />
              <Stat
                label="Article views"
                value={totals.articleViews.current}
                sub={<Delta current={totals.articleViews.current} previous={totals.articleViews.previous} period={label.period} />}
              />
              <Stat
                label="Articles read"
                value={totals.articlesRead.current}
                sub={<Delta current={totals.articlesRead.current} previous={totals.articlesRead.previous} period={label.period} />}
              />
              <Stat
                label="Referred visits"
                value={totals.referred.current}
                sub={<Delta current={totals.referred.current} previous={totals.referred.previous} period={label.period} />}
              />
            </StatStrip>

            <Section
              title="Daily page views"
              description={`${label.long}, all pages. Days are UTC; today is still counting.`}
            >
              <AreaChart points={daily} caption={`Daily page views, ${label.long.toLowerCase()}`} />
            </Section>

            <div className="grid gap-12 lg:grid-cols-2">
              <Section title="Where readers go" description="Page views by type of page.">
                <BarList
                  rows={groups
                    .filter((g) => g.views > 0)
                    .map((g) => ({ key: g.group, label: PATH_GROUP_LABELS[g.group] ?? g.group, value: g.views }))}
                  total={groupTotal}
                  emptyLabel="No page views in this period."
                />
              </Section>
              <Section
                title="Top referrers"
                description="Sites that sent readers here. Visits with no referrer (typed addresses, apps, private browsing) are not listed."
              >
                <BarList
                  rows={referrers.map((r) => ({ key: r.host, label: r.host, value: r.views }))}
                  total={totals.referred.current}
                  unit="visits"
                  emptyLabel="No referred visits in this period."
                />
              </Section>
            </div>

            <Section title="Top articles" description={`By views in the ${label.long.toLowerCase()}.`}>
              {top.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-ink">
                        <th scope="col" className="label w-10 py-2 pr-3 font-semibold text-muted">
                          #
                        </th>
                        <th scope="col" className="label py-2 pr-4 font-semibold">
                          Article
                        </th>
                        <th scope="col" className="label py-2 pr-4 text-right font-semibold">
                          {label.tab}
                        </th>
                        <th scope="col" className="label py-2 pr-4 text-right font-semibold">
                          All time
                        </th>
                        <th scope="col" className="label hidden py-2 font-semibold md:table-cell">
                          Published
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {top.map((a, i) => (
                        <tr key={a.id} className="border-b border-rule-soft align-baseline">
                          <td className="py-3 pr-3 font-mono text-xs text-muted tabular">{i + 1}</td>
                          <th scope="row" className="py-3 pr-4 font-normal">
                            <Link href={`/admin/articles/${a.id}/edit`} className="font-medium text-ink hover:underline hover:underline-offset-4">
                              {a.title || "Untitled"}
                            </Link>
                            {a.status !== "published" ? (
                              <span className="ml-2 align-middle">
                                <StatusBadge status={a.status} />
                              </span>
                            ) : null}
                          </th>
                          <td className="py-3 pr-4 text-right font-mono tabular">{formatNumber(a.views)}</td>
                          <td className="py-3 pr-4 text-right font-mono tabular text-muted">{formatNumber(a.allTime)}</td>
                          <td className="meta hidden py-3 md:table-cell">{a.publishedAt ? <LocalTime iso={a.publishedAt} /> : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-6 text-sm text-muted">No article views in this period.</p>
              )}
            </Section>
          </>
        )}

        <div className="grid gap-12 lg:grid-cols-2">
          {hasAnyData ? (
            <Section title="Popular categories" description="Article views by the article’s category.">
              <BarList
                rows={categories.map((c) => ({
                  key: c.id ?? "none",
                  label: c.name,
                  value: c.views,
                  note: `${c.articles} ${c.articles === 1 ? "article" : "articles"}`,
                }))}
                total={categoryTotal}
                emptyLabel="No article views in this period."
              />
            </Section>
          ) : null}
          <Section title="Publishing activity" description="Articles that went live each week, last 12 weeks (weeks start Monday, UTC).">
            <ColumnChart
              caption="Articles published per week, last 12 weeks"
              unit={["article", "articles"]}
              columns={weeks.map((w) => ({
                key: w.week,
                label: dayLabel(w.week),
                longLabel: `Week of ${dayLabel(w.week, true)}`,
                value: w.count,
              }))}
            />
            <p className="meta mt-3 normal-case">
              {formatNumber(weeks.reduce((s, w) => s + w.count, 0))} published in 12 weeks
            </p>
          </Section>
        </div>

        <aside className="flex gap-4 border-t border-rule-soft pt-5 text-[0.8125rem] leading-relaxed text-muted">
          <span className="label shrink-0 pt-px text-ink">Privacy</span>
          <p className="max-w-3xl">
            Analytics on BreezeSK are cookieless and aggregated. Only daily totals are stored: page views per day and type of page,
            views per article, and the referring site’s host name. No cookies are set and nothing that identifies an individual reader
            is kept, so there are no visitor profiles to inspect here.
            {totals.firstDay ? ` Counting since ${dayLabel(totals.firstDay, true)}.` : ""}
          </p>
        </aside>
      </PendingRegion>
    </PendingNavigation>
  );
}
