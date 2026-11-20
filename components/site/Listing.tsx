import Link from "next/link";
import type { ReactNode } from "react";
import type { ArticleCard as Card } from "@/lib/public/queries";
import { ArticleCard, ArticleGrid } from "./ArticleCard";
import { Eyebrow } from "./Eyebrow";
import { Pagination } from "./Pagination";

/** Archive-style page header: label, oversized title, optional description and count. */
export function ListingHeader({
  eyebrow,
  title,
  description,
  aside,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: string;
  aside?: ReactNode;
}) {
  return (
    <header className="container-page pt-7 md:pt-12">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="headline mt-4 max-w-6xl text-[3rem] leading-[0.95] sm:text-7xl lg:text-[7.5rem]">{title}</h1>
      <div className="mt-8 grid gap-4 border-t border-ink pt-4 md:grid-cols-12">
        {description ? <p className="font-serif text-lg leading-relaxed text-ink-2 md:col-span-7 md:text-xl">{description}</p> : <span className="md:col-span-7" />}
        {aside ? <div className="meta md:col-span-4 md:col-start-9 md:text-right">{aside}</div> : null}
      </div>
    </header>
  );
}

/** Lead story + editorial grid, used by category and tag pages. */
export function ArticleListing({
  articles,
  page,
  pages,
  makeHref,
  empty,
}: {
  articles: Card[];
  page: number;
  pages: number;
  makeHref: (page: number) => string;
  empty: string;
}) {
  if (!articles.length) {
    // A page number past the end (an old link, or a hand-typed ?page=99) isn't "nothing here yet".
    const pastTheEnd = page > 1 && pages >= 1;
    return (
      <div className="container-page mt-16">
        <p className="border-y border-rule-soft py-16 text-center font-serif text-2xl text-muted">
          {pastTheEnd ? (
            <>
              There’s no page {page} here.{" "}
              <Link href={makeHref(1)} className="text-ink underline decoration-rule-soft underline-offset-4 hover:decoration-ink">
                Back to the first page
              </Link>
              .
            </>
          ) : (
            empty
          )}
        </p>
      </div>
    );
  }
  const [lead, ...rest] = page === 1 ? articles : [null, ...articles];
  return (
    <div className="container-page mt-12 md:mt-16">
      {lead ? (
        <div className="mb-16 md:mb-24">
          <ArticleCard card={lead} variant="lead" preload />
        </div>
      ) : null}
      {rest.length ? (
        <div className={lead ? "border-t border-ink pt-10" : ""}>
          <ArticleGrid cards={rest.filter((c): c is Card => !!c)} />
        </div>
      ) : null}
      <Pagination page={page} pages={pages} makeHref={makeHref} />
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <div className="container-page mt-16 animate-pulse" aria-hidden>
      <div className="grid gap-10 md:grid-cols-12">
        <div className="aspect-[5/4] bg-paper-2 md:col-span-7" />
        <div className="space-y-4 md:col-span-5">
          <div className="h-3 w-24 bg-paper-2" />
          <div className="h-14 bg-paper-2" />
          <div className="h-14 w-3/4 bg-paper-2" />
        </div>
      </div>
    </div>
  );
}
