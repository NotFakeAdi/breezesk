import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { z } from "zod";
import { ArticleFilters } from "@/components/admin/articles/article-filters";
import { ArticlesTable, type ArticleListRow } from "@/components/admin/articles/articles-table";
import { cn, formatNumber } from "@/components/admin/format";
import { LinkButton } from "@/components/admin/link-button";
import { NewArticleButton } from "@/components/admin/new-article-button";
import { PendingLink, PendingNavigation, PendingRegion } from "@/components/admin/pending-navigation";
import { Bone, TableSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import type { ArticleStatus } from "@/lib/articles/schema";
import { articleStatusCounts, listAdminArticles, listTaxonomy } from "@/lib/articles/service";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Articles" };

const PAGE_SIZE = 20;
const TABS: { key: ArticleStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "draft", label: "Drafts" },
  { key: "scheduled", label: "Scheduled" },
  { key: "archived", label: "Archived" },
];
const SORTS = ["updated", "published", "title", "views"] as const;
type Sort = (typeof SORTS)[number];

type Query = { status: ArticleStatus | "all"; q: string; category: string; sort: Sort; page: number };

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

function parseQuery(sp: Record<string, string | string[] | undefined>): Query {
  const status = first(sp.status);
  const sort = first(sp.sort);
  const category = first(sp.category);
  const page = Number.parseInt(first(sp.page), 10);
  return {
    status: TABS.some((t) => t.key === status) ? (status as Query["status"]) : "all",
    q: first(sp.q).trim().slice(0, 100),
    category: z.uuid().safeParse(category).success ? category : "",
    sort: (SORTS as readonly string[]).includes(sort) ? (sort as Sort) : "updated",
    page: Number.isFinite(page) && page > 1 ? Math.min(page, 10_000) : 1,
  };
}

/** Builds an /admin/articles URL, dropping defaults so links stay short. */
function hrefFor(query: Query, patch: Partial<Query>): string {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.status !== "all") params.set("status", next.status);
  if (next.q) params.set("q", next.q);
  if (next.category) params.set("category", next.category);
  if (next.sort !== "updated") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const qs = params.toString();
  return qs ? `/admin/articles?${qs}` : "/admin/articles";
}

export default function ArticlesPage({ searchParams }: PageProps<"/admin/articles">) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Content"
        title="Articles"
        description="Everything written for BreezeSK: drafts, scheduled pieces, the live archive."
        actions={<NewArticleButton />}
      />
      <Suspense fallback={<ArticlesSkeleton />}>
        <ArticlesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function ArticlesSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="flex gap-6 border-b border-rule-soft pb-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Bone key={i} className="h-4 w-20" />
        ))}
      </div>
      <Bone className="h-10 w-full max-w-2xl" />
      <TableSkeleton rows={8} cols={6} />
    </div>
  );
}

function isLive(status: ArticleStatus, publishedAt: string | null, now: number) {
  return status === "published" || (status === "scheduled" && !!publishedAt && new Date(publishedAt).getTime() <= now);
}

async function ArticlesContent({ searchParams }: { searchParams: PageProps<"/admin/articles">["searchParams"] }) {
  await requireAdminPage();
  const query = parseQuery(await searchParams);
  const [list, counts, taxonomy] = await Promise.all([
    listAdminArticles({
      status: query.status,
      q: query.q || undefined,
      categoryId: query.category || undefined,
      sort: query.sort,
      page: query.page,
      pageSize: PAGE_SIZE,
    }),
    articleStatusCounts(),
    listTaxonomy(),
  ]);
  const now = requestTime();
  const rows: ArticleListRow[] = list.items.map((r) => ({ ...r, live: isLive(r.status, r.publishedAt, now) }));
  const filtered = !!(query.q || query.category);
  const startIndex = (list.page - 1) * list.pageSize;

  return (
    <PendingNavigation>
      <nav aria-label="Filter by status" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-6 border-b border-rule-soft">
          {TABS.map((tab) => {
            const active = tab.key === query.status;
            return (
              <li key={tab.key}>
                <PendingLink
                  href={hrefFor(query, { status: tab.key, page: 1 })}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "-mb-px flex items-baseline gap-2 border-b-2 pb-2.5 pt-1 text-sm transition-colors",
                    active ? "border-ink font-medium text-ink" : "border-transparent text-ink-2 hover:text-ink",
                  )}
                >
                  {tab.label}
                  <span className={cn("font-mono text-[0.6875rem] tabular", active ? "text-ink" : "text-muted")}>
                    {formatNumber(counts[tab.key])}
                  </span>
                </PendingLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-5">
        <ArticleFilters
          q={query.q}
          category={query.category}
          sort={query.sort}
          categories={taxonomy.categories}
          baseHref={hrefFor(query, { q: "", category: "", sort: "updated", page: 1 })}
          status={query.status}
        />
      </div>

      <PendingRegion className="mt-6">
        {rows.length ? (
          <>
            <ArticlesTable rows={rows} />
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="meta" aria-live="polite">
                {formatNumber(startIndex + 1)}–{formatNumber(startIndex + rows.length)} of {formatNumber(list.total)}
              </p>
              {list.pages > 1 ? (
                <nav aria-label="Pagination" className="flex items-center gap-2">
                  {list.page > 1 ? (
                    <PendingLink href={hrefFor(query, { page: list.page - 1 })} className="label border border-ink px-3 py-2 hover:bg-ink hover:text-paper">
                      ← Newer
                    </PendingLink>
                  ) : (
                    <span className="label border border-rule-soft px-3 py-2 text-muted/60" aria-disabled>
                      ← Newer
                    </span>
                  )}
                  <span className="meta px-2">
                    Page {list.page} of {list.pages}
                  </span>
                  {list.page < list.pages ? (
                    <PendingLink href={hrefFor(query, { page: list.page + 1 })} className="label border border-ink px-3 py-2 hover:bg-ink hover:text-paper">
                      Older →
                    </PendingLink>
                  ) : (
                    <span className="label border border-rule-soft px-3 py-2 text-muted/60" aria-disabled>
                      Older →
                    </span>
                  )}
                </nav>
              ) : null}
            </div>
          </>
        ) : list.total > 0 ? (
          <Empty
            title="This page is empty"
            description="There are fewer articles than that page number suggests."
            action={<LinkButton href={hrefFor(query, { page: 1 })}>Back to page one</LinkButton>}
          />
        ) : filtered ? (
          <Empty
            title="No articles match"
            description={`Nothing ${query.status === "all" ? "" : `in ${TABS.find((t) => t.key === query.status)?.label.toLowerCase()} `}matches ${query.q ? `“${query.q}”` : "these filters"}${query.q && query.category ? " in that category" : ""}.`}
            action={
              <LinkButton href={hrefFor(query, { q: "", category: "", page: 1 })} variant="secondary">
                Clear filters
              </LinkButton>
            }
          />
        ) : (
          <TabEmpty status={query.status} hasAny={counts.all > 0} />
        )}
      </PendingRegion>
    </PendingNavigation>
  );
}

/** The request's wall-clock time (dynamic render, after the session read). */
function requestTime() {
  return Date.now();
}

function Empty({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center border border-dashed border-rule-soft px-6 py-16 text-center">
      <p className="headline text-2xl">{title}</p>
      <p className="mt-2 max-w-md text-sm text-muted">{description}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

const TAB_EMPTY: Record<ArticleStatus | "all", { title: string; description: string }> = {
  all: {
    title: "No articles yet",
    description: "Every piece starts as a private draft. Write the first one — nothing is public until you press Publish.",
  },
  published: {
    title: "Nothing published yet",
    description: "Articles you publish appear here and on the site. Finish a draft and publish it from the editor.",
  },
  draft: {
    title: "No drafts",
    description: "Drafts are private works in progress. Start one whenever an idea needs somewhere to live.",
  },
  scheduled: {
    title: "Nothing scheduled",
    description: "Pick a future date in the editor’s publish menu and the article goes live on its own, on time.",
  },
  archived: {
    title: "The archive is empty",
    description: "Archived articles are hidden from readers but kept here with their revisions, ready to restore.",
  },
};

function TabEmpty({ status, hasAny }: { status: ArticleStatus | "all"; hasAny: boolean }) {
  const copy = TAB_EMPTY[status];
  return (
    <Empty
      title={copy.title}
      description={copy.description}
      action={<NewArticleButton label={hasAny ? "Write a new article" : "Write your first article"} variant={status === "all" ? "primary" : "secondary"} />}
    />
  );
}
