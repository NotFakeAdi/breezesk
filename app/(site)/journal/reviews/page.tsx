import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Eyebrow } from "@/components/site/Eyebrow";
import { formatDateKey, titleCase } from "@/components/journal/format";
import { REVIEW_SCOPES, type ReviewScope } from "@/lib/journal/constants";
import { getPublicReviews } from "@/lib/journal/server/public";
import { pageOpenGraph } from "@/lib/public/site";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Weekly & monthly reviews";
  const description = "Published weekly and monthly trading reviews, with figures computed from published trades only.";
  return {
    title,
    description,
    alternates: { canonical: "/journal/reviews" },
    openGraph: await pageOpenGraph({ title, description, path: "/journal/reviews" }),
  };
}

function makeHref(scope?: string) {
  return scope ? `/journal/reviews?scope=${scope}` : "/journal/reviews";
}

async function ReviewsList({ scope }: { scope?: ReviewScope }) {
  const reviews = await getPublicReviews(scope);
  if (!reviews.length) return <p className="py-20 text-center font-serif text-xl text-muted">No published reviews yet.</p>;
  return (
    <ul className="divide-y divide-rule-soft border-y border-rule-soft">
      {reviews.map((r) => (
        <li key={r.slug} className="flex flex-wrap items-baseline justify-between gap-2 py-4">
          <div>
            <Link href={`/journal/reviews/${r.slug}`} className="headline text-xl hover:text-accent hover:underline">
              {r.title}
            </Link>
            <p className="meta mt-1 normal-case tracking-normal text-muted">
              {titleCase(r.kind)} · {titleCase(r.scope)} · {formatDateKey(r.periodStart)} – {formatDateKey(r.periodEnd)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

async function ReviewsBody({ searchParams }: PageProps<"/journal/reviews">) {
  const sp = await searchParams;
  const scope = REVIEW_SCOPES.includes(sp.scope as ReviewScope) ? (sp.scope as ReviewScope) : undefined;

  return (
    <>
      <header className="container-page pt-7 md:pt-10">
        <Eyebrow>Journal</Eyebrow>
        <h1 className="headline mt-4 text-[2.6rem] leading-[0.98] sm:text-6xl">Reviews</h1>
      </header>
      <div className="container-page mt-8">
        <nav aria-label="Filter reviews" className="flex flex-wrap gap-2 border-b border-rule-soft pb-6">
          <Link href={makeHref()} aria-current={!scope ? "page" : undefined} className={`label border px-3 py-2 ${!scope ? "border-ink bg-ink text-paper" : "border-rule-soft hover:border-ink"}`}>
            All
          </Link>
          {REVIEW_SCOPES.map((s) => (
            <Link
              key={s}
              href={makeHref(s)}
              aria-current={scope === s ? "page" : undefined}
              className={`label border px-3 py-2 ${scope === s ? "border-ink bg-ink text-paper" : "border-rule-soft hover:border-ink"}`}
            >
              {titleCase(s)}
            </Link>
          ))}
        </nav>
        <div className="mt-8">
          <Suspense fallback={<div className="h-64 animate-pulse bg-paper-2/60" />}>
            <ReviewsList scope={scope} />
          </Suspense>
        </div>
      </div>
    </>
  );
}

export default function ReviewsPage(props: PageProps<"/journal/reviews">) {
  return (
    <Suspense fallback={<div className="container-page mt-10 h-96 animate-pulse bg-paper-2/60" />}>
      <ReviewsBody {...props} />
    </Suspense>
  );
}
