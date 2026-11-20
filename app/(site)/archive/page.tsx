import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListingHeader } from "@/components/site/Listing";
import { Pagination, parsePage } from "@/components/site/Pagination";
import { formatDate, plural } from "@/lib/format";
import { getArchivePage, getCategories, getPublicStats, type ArticleCard } from "@/lib/public/queries";
import { pageOpenGraph } from "@/lib/public/site";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Archive";
  const description = "Everything I’ve published, newest first.";
  return {
    title,
    description,
    alternates: { canonical: "/archive" },
    openGraph: await pageOpenGraph({ title, description, path: "/archive" }),
  };
}

function groupByMonth(articles: ArticleCard[]) {
  const groups: { label: string; items: ArticleCard[] }[] = [];
  for (const a of articles) {
    const label = formatDate(a.publishedAt, "month");
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(a);
    else groups.push({ label, items: [a] });
  }
  return groups;
}

async function ArchiveList({ searchParams }: { searchParams: PageProps<"/archive">["searchParams"] }) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const section = typeof sp.section === "string" ? sp.section.slice(0, 80) : undefined;
  const [data, categories] = await Promise.all([getArchivePage(page, section), getCategories()]);
  const makeHref = (p: number) => {
    const q = new URLSearchParams();
    if (section) q.set("section", section);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `/archive?${s}` : "/archive";
  };

  return (
    <div className="container-page mt-10">
      <nav aria-label="Filter by section" className="flex flex-wrap gap-2 border-b border-rule-soft pb-6">
        <Link
          href="/archive"
          aria-current={!section ? "page" : undefined}
          className={`label border px-3 py-2 ${!section ? "border-ink bg-ink text-paper" : "border-rule-soft hover:border-ink"}`}
        >
          All
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/archive?section=${c.slug}`}
            aria-current={section === c.slug ? "page" : undefined}
            className={`label border px-3 py-2 ${section === c.slug ? "border-ink bg-ink text-paper" : "border-rule-soft hover:border-ink"}`}
          >
            {c.name} <span className="meta ml-1 text-inherit opacity-70">{c.count}</span>
          </Link>
        ))}
      </nav>

      {data.articles.length ? (
        <div className="mt-6">
          {groupByMonth(data.articles).map((group) => (
            <section key={group.label} className="grid gap-4 border-b border-rule-soft py-8 md:grid-cols-12">
              <h2 className="label md:col-span-3 md:pt-2">{group.label}</h2>
              <ol className="md:col-span-9">
                {group.items.map((a) => (
                  <li key={a.id} className="group grid grid-cols-[4.5rem_1fr] items-baseline gap-4 py-2.5 md:grid-cols-[5rem_1fr_12rem]">
                    <time dateTime={a.publishedAt} className="meta tabular">
                      {formatDate(a.publishedAt, "day")}
                    </time>
                    <Link href={`/articles/${a.slug}`} className="headline text-[1.35rem] leading-snug group-hover:underline md:text-[1.6rem]">
                      {a.title}
                    </Link>
                    <span className="label col-start-2 text-muted md:col-start-auto md:text-right">{a.category?.name}</span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      ) : (
        <p className="py-20 text-center font-serif text-2xl text-muted">
          {page > 1 ? (
            <>
              There’s no page {page} here.{" "}
              <Link href={makeHref(1)} className="text-ink underline decoration-rule-soft underline-offset-4 hover:decoration-ink">
                Back to the first page
              </Link>
              .
            </>
          ) : section ? (
            "Nothing in this section yet."
          ) : (
            "Nothing here yet. My first piece is on its way."
          )}
        </p>
      )}
      <Pagination page={page} pages={data.pages} makeHref={makeHref} />
    </div>
  );
}

export default async function ArchivePage({ searchParams }: PageProps<"/archive">) {
  const stats = await getPublicStats();
  return (
    <>
      <ListingHeader
        eyebrow="Archive"
        title="Everything, in order."
        description="Everything I’ve published, newest first. Filter by section, or search for something specific."
        aside={
          <>
            {plural(stats.total, "article")}
            {stats.first ? <> · since {formatDate(stats.first, "month")}</> : null}
          </>
        }
      />
      <Suspense fallback={<div className="container-page mt-10 h-96 animate-pulse bg-paper-2/60" />}>
        <ArchiveList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
