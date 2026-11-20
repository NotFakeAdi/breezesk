import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArticleCard } from "@/components/site/ArticleCard";
import { Eyebrow } from "@/components/site/Eyebrow";
import { Pagination, parsePage } from "@/components/site/Pagination";
import { plural } from "@/lib/format";
import { getCategories, getPopularTags, searchArticles } from "@/lib/public/queries";
import { pageOpenGraph } from "@/lib/public/site";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Search";
  const description = "Search everything I’ve written.";
  return {
    title,
    description,
    robots: { index: false, follow: true },
    alternates: { canonical: "/search" },
    openGraph: await pageOpenGraph({ title, description, path: "/search" }),
  };
}

async function SearchForm({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const q = (await searchParams).q;
  const query = typeof q === "string" ? q.slice(0, 120) : "";
  return (
    <form action="/search" method="get" role="search" className="mt-8 flex items-end gap-4 border-b border-ink pb-2">
      <label htmlFor="q" className="sr-only">
        Search my writing
      </label>
      <input
        id="q"
        name="q"
        type="search"
        defaultValue={query}
        placeholder="Search articles…"
        autoComplete="off"
        autoFocus
        maxLength={120}
        className="headline w-full min-w-0 text-ellipsis bg-transparent text-[2rem] leading-tight placeholder:text-muted/50 focus:outline-none sm:text-5xl"
      />
      <button type="submit" className="label shrink-0 pb-2 hover:text-accent">
        Search →
      </button>
    </form>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const sp = await searchParams;
  const query = typeof sp.q === "string" ? sp.q.trim().slice(0, 120) : "";
  const page = parsePage(sp.page);

  if (query.length < 2) {
    const [categories, tags] = await Promise.all([getCategories(), getPopularTags(30)]);
    return (
      <div className="mt-12 grid gap-12 md:grid-cols-2">
        <section>
          <h2 className="label mb-4 text-muted">Browse sections</h2>
          <ul className="border-t border-rule-soft">
            {categories.map((c) => (
              <li key={c.id} className="border-b border-rule-soft">
                <Link href={`/category/${c.slug}`} className="flex items-baseline justify-between py-3 hover:text-accent">
                  <span className="headline text-2xl">{c.name}</span>
                  <span className="meta">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {tags.length ? (
          <section>
            <h2 className="label mb-4 text-muted">Popular tags</h2>
            <ul className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <li key={t.id}>
                  <Link href={`/tag/${t.slug}`} className="meta inline-block border border-rule-soft px-2.5 py-1.5 text-ink hover:border-ink">
                    #{t.name} <span className="text-muted">{t.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    );
  }

  const data = await searchArticles(query, page);
  return (
    <div className="mt-8">
      <p className="meta" aria-live="polite">
        {plural(data.total, "result")} for “{query}”
      </p>
      {data.articles.length ? (
        <div className="mt-6 border-t border-ink">
          {data.articles.map((card, i) => (
            <ArticleCard key={card.id} card={card} variant="row" index={(page - 1) * 12 + i + 1} />
          ))}
        </div>
      ) : (
        <div className="mt-10 border-y border-rule-soft py-16 text-center">
          <p className="headline text-3xl">Nothing I’ve written matches that.</p>
          <p className="mt-3 text-muted">
            Try fewer or different words, or browse the{" "}
            <Link href="/archive" className="text-ink underline underline-offset-4">
              archive
            </Link>
            .
          </p>
        </div>
      )}
      <Pagination page={page} pages={data.pages} makeHref={(p) => `/search?q=${encodeURIComponent(query)}${p > 1 ? `&page=${p}` : ""}`} />
    </div>
  );
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="container-page pt-7 md:pt-12">
      <Eyebrow as="h1">Search</Eyebrow>
      <Suspense fallback={<div className="mt-8 h-20 border-b border-ink" />}>
        <SearchForm searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="mt-12 h-64 animate-pulse bg-paper-2/60" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
