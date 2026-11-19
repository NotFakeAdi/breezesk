import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Sparkline } from "@/components/admin/charts/sparkline";
import { dayLabel, formatNumber, plural } from "@/components/admin/format";
import { NewArticleButton } from "@/components/admin/new-article-button";
import { Bone, PanelSkeleton, StatStripSkeleton } from "@/components/admin/skeletons";
import { Delta, Stat, StatStrip } from "@/components/admin/stat";
import { Section } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { LocalTime, Today } from "@/components/admin/time";
import { PageHeader } from "@/components/admin/ui";
import {
  countMediaMissingAlt,
  getDashboardStats,
  getEditorialActivity,
  getMostRead,
  getRecentlyEdited,
  getUpcomingScheduled,
} from "@/lib/admin/dashboard";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Dashboard" };

const editHref = (id: string) => `/admin/articles/${id}/edit`;

export default function DashboardPage() {
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={<Today />}
        title="Dashboard"
        description="Readership, publishing and recent changes across BreezeSK."
        actions={<NewArticleButton />}
      />

      <Suspense fallback={<StatsSkeleton />}>
        <Stats />
      </Suspense>

      <div className="grid gap-x-12 gap-y-12 lg:grid-cols-12">
        <div className="space-y-12 lg:col-span-7">
          <Suspense fallback={<PanelSkeleton lines={5} />}>
            <MostRead />
          </Suspense>
          <Suspense fallback={<PanelSkeleton lines={6} />}>
            <RecentlyEdited />
          </Suspense>
        </div>
        <div className="space-y-12 lg:col-span-5">
          <QuickActions />
          <Suspense fallback={<PanelSkeleton lines={3} />}>
            <Upcoming />
          </Suspense>
          <Suspense fallback={<PanelSkeleton lines={6} />}>
            <Activity />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- Stats --------------------------------- */

function StatsSkeleton() {
  return (
    <div className="space-y-8">
      <StatStripSkeleton />
      <Bone className="h-20 w-full" />
    </div>
  );
}

async function Stats() {
  await requireAdminPage();
  const s = await getDashboardStats();
  const total30 = s.series.reduce((sum, p) => sum + p.views, 0);
  const peak = s.series.reduce((best, p) => (p.views > best.views ? p : best), s.series[0] ?? { day: "", views: 0 });
  const today = s.series[s.series.length - 1];

  return (
    <div className="space-y-8">
      <StatStrip>
        <Stat label="Published" value={s.counts.published} href="/admin/articles?status=published" sub="Live on the site" />
        <Stat label="Drafts" value={s.counts.draft} href="/admin/articles?status=draft" sub="Private, in progress" />
        <Stat label="Scheduled" value={s.counts.scheduled} href="/admin/articles?status=scheduled" sub="Queued to go live" />
        <Stat label="Article views" value={s.articleViewsAllTime} href="/admin/analytics?range=365" sub="All time" />
        <Stat
          label="Page views · 30 days"
          value={s.pageViews30}
          href="/admin/analytics?range=30"
          sub={<Delta current={s.pageViews30} previous={s.pageViewsPrev30} period="30 days" />}
          className="col-span-2 sm:col-span-1"
        />
      </StatStrip>

      <section aria-labelledby="readership-title" className="grid gap-6 border-b border-rule-soft pb-8 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-10">
        <div>
          <p className="meta">Readership</p>
          <h2 id="readership-title" className="headline mt-2 text-2xl">
            Daily page views, last 30 days
          </h2>
          {total30 > 0 ? (
            <p className="mt-2 text-[0.8125rem] leading-relaxed text-muted">
              Peak of {formatNumber(peak.views)} on {dayLabel(peak.day)}; {formatNumber(today?.views ?? 0)} so far today (UTC).{" "}
              <Link href="/admin/analytics" className="text-ink underline decoration-rule-soft underline-offset-4 hover:decoration-ink">
                Full analytics
              </Link>
            </p>
          ) : null}
        </div>
        {total30 > 0 ? (
          <div>
            <Sparkline points={s.series} height={84} />
            <div className="meta mt-2 flex justify-between">
              <span>{dayLabel(s.series[0].day)}</span>
              <span>{dayLabel(s.series[s.series.length - 1].day)}</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center border border-dashed border-rule-soft px-5 py-6 text-sm text-muted">
            No page views recorded in the last 30 days. Readership appears here as soon as readers arrive. Analytics are
            cookieless and counted per day.
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------- Most read ------------------------------- */

async function MostRead() {
  await requireAdminPage();
  const rows = await getMostRead(30, 5);
  const max = Math.max(1, ...rows.map((r) => r.views));
  return (
    <Section
      title="Most read · last 30 days"
      action={
        <Link href="/admin/analytics" className="meta hover:text-ink">
          Analytics →
        </Link>
      }
    >
      {rows.length ? (
        <ol>
          {rows.map((r, i) => (
            <li key={r.id} className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-x-4 border-b border-rule-soft py-3.5 last:border-b-0">
              <span className="headline text-3xl leading-none text-muted" aria-hidden>
                {i + 1}
              </span>
              <div className="min-w-0">
                <Link href={editHref(r.id)} className="font-serif text-lg leading-snug text-ink hover:underline hover:underline-offset-4">
                  {r.title || "Untitled"}
                </Link>
                <div className="mt-2 h-[2px] bg-paper-2" aria-hidden>
                  <div className="h-full bg-ink" style={{ width: `${(r.views / max) * 100}%` }} />
                </div>
              </div>
              <span className="font-mono text-sm tabular text-ink">
                {formatNumber(r.views)}
                <span className="sr-only"> views</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="border border-dashed border-rule-soft px-5 py-8 text-sm text-muted">
          No article has been read in the last 30 days yet. Once readers arrive, the five most-read pieces appear here.
        </p>
      )}
    </Section>
  );
}

/* ----------------------------- Recently edited ---------------------------- */

async function RecentlyEdited() {
  await requireAdminPage();
  const rows = await getRecentlyEdited(6);
  return (
    <Section
      title="Recently edited"
      action={
        <Link href="/admin/articles" className="meta hover:text-ink">
          All articles →
        </Link>
      }
    >
      {rows.length ? (
        <ul>
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-1.5 border-b border-rule-soft py-3 last:border-b-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
              <div className="min-w-0">
                <Link href={editHref(r.id)} className="text-[0.9375rem] font-medium text-ink hover:underline hover:underline-offset-4">
                  {r.title || "Untitled"}
                </Link>
                <div className="mt-1.5">
                  <StatusBadge status={r.status} pending={r.hasPendingChanges} />
                </div>
              </div>
              <span className="meta shrink-0">
                <LocalTime iso={r.updatedAt} style="relative" />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="border border-dashed border-rule-soft px-5 py-8">
          <p className="headline text-xl">Nothing written yet</p>
          <p className="mt-1 text-sm text-muted">Start a draft. It stays private until you publish it.</p>
          <div className="mt-4">
            <NewArticleButton label="Write your first article" variant="secondary" size="sm" />
          </div>
        </div>
      )}
    </Section>
  );
}

/* ------------------------------- Quick actions ---------------------------- */

function QuickActions() {
  const tile = "flex flex-col justify-between gap-6 border border-rule-soft p-4 transition-colors hover:border-ink";
  return (
    <Section title="Quick actions">
      <div className="grid grid-cols-2 gap-3">
        <div className={tile}>
          <span className="text-[0.8125rem] leading-snug text-muted">Start a private draft in the editor.</span>
          <NewArticleButton size="sm" className="self-start" />
        </div>
        <Link href="/admin/media#upload" className={tile}>
          <span className="text-[0.8125rem] leading-snug text-muted">Add photographs and charts to the library.</span>
          <span className="label text-ink">Upload images →</span>
        </Link>
        <Link href="/admin/settings/homepage" className={tile}>
          <span className="text-[0.8125rem] leading-snug text-muted">Arrange sections on the front page.</span>
          <span className="label text-ink">Edit homepage →</span>
        </Link>
        <a href="/" target="_blank" rel="noopener noreferrer" className={tile}>
          <span className="text-[0.8125rem] leading-snug text-muted">See the magazine as readers do.</span>
          <span className="label text-ink">
            View site <span aria-hidden>↗</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </span>
        </a>
      </div>
      <Suspense fallback={null}>
        <AltTextReminder />
      </Suspense>
    </Section>
  );
}

async function AltTextReminder() {
  await requireAdminPage();
  const missing = await countMediaMissingAlt();
  if (!missing) return null;
  return (
    <p className="mt-4 border-l-2 border-accent pl-3 text-[0.8125rem] leading-snug text-ink-2">
      {plural(missing, "image")} in the library {missing === 1 ? "has" : "have"} no alt text.{" "}
      <Link href="/admin/media" className="text-ink underline decoration-rule-soft underline-offset-4 hover:decoration-ink">
        Describe {missing === 1 ? "it" : "them"}
      </Link>{" "}
      so every reader gets the picture.
    </p>
  );
}

/* --------------------------------- Upcoming ------------------------------- */

async function Upcoming() {
  await requireAdminPage();
  const rows = await getUpcomingScheduled(5);
  return (
    <Section
      title="Up next"
      action={
        rows.length ? (
          <Link href="/admin/articles?status=scheduled" className="meta hover:text-ink">
            Scheduled →
          </Link>
        ) : null
      }
    >
      {rows.length ? (
        <ul>
          {rows.map((r) => (
            <li key={r.id} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 border-b border-rule-soft py-3 last:border-b-0">
              <span className="meta pt-0.5 leading-snug">
                <LocalTime iso={r.publishedAt} style="datetime" />
              </span>
              <div className="min-w-0">
                <Link href={editHref(r.id)} className="text-[0.9375rem] font-medium text-ink hover:underline hover:underline-offset-4">
                  {r.title || "Untitled"}
                </Link>
                {r.isDue ? <p className="mt-1 text-[0.8125rem] text-muted">Its time has passed, so it is already live.</p> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Nothing is scheduled. Choose a date in the editor’s publish menu to queue an article.</p>
      )}
    </Section>
  );
}

/* --------------------------------- Activity ------------------------------- */

const LINKABLE = new Set(["article.created", "article.published", "article.updated", "article.scheduled", "article.unpublished", "article.archived", "article.restored", "article.duplicated", "article.saved"]);

async function Activity() {
  await requireAdminPage();
  const rows = await getEditorialActivity(8);
  return (
    <Section title="Recent activity">
      {rows.length ? (
        <ol>
          {rows.map((r) => {
            const href =
              r.entityType === "article" && r.entityId && LINKABLE.has(r.action)
                ? editHref(r.entityId)
                : r.entityType === "category"
                  ? "/admin/categories"
                  : r.entityType === "tag"
                    ? "/admin/tags"
                    : r.entityType === "media"
                      ? "/admin/media"
                      : null;
            return (
              <li key={r.id} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 border-b border-rule-soft py-3 last:border-b-0">
                <span className="meta pt-0.5">
                  <LocalTime iso={r.createdAt} style="relative" />
                </span>
                <p className="min-w-0 text-[0.875rem] leading-snug text-ink-2">
                  {href ? (
                    <Link href={href} className="text-ink hover:underline hover:underline-offset-4">
                      {r.summary}
                    </Link>
                  ) : (
                    r.summary
                  )}
                  {r.userName ? <span className="meta ml-2 normal-case">{r.userName}</span> : null}
                </p>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm text-muted">No activity yet. Publishing, scheduling and taxonomy changes are logged here.</p>
      )}
    </Section>
  );
}
