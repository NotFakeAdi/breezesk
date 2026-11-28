import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleListing, ListingHeader, ListingSkeleton } from "@/components/site/Listing";
import { parsePage } from "@/components/site/Pagination";
import { plural } from "@/lib/format";
import { getPopularTags, getTagPage } from "@/lib/public/queries";
import { pageOpenGraph, SAMPLE_TAG_SLUG } from "@/lib/public/site";

/**
 * The slug is resolved before rendering (not streamed behind Suspense) so an
 * unknown slug returns a real 404 status instead of a soft 404. Known slugs
 * are prerendered by generateStaticParams, so this only affects new URLs.
 */
export const instant = false;

export async function generateStaticParams() {
  const tags = await getPopularTags(50);
  return tags.length ? tags.map((t) => ({ slug: t.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/tag/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getTagPage(slug, 1);
  // Next adds the noindex tag to 404s itself.
  if (!data || data.total === 0) return { title: "Page not found" };
  const title = `#${data.tag.name}`;
  const description = data.tag.description || `Pieces I’ve tagged ${data.tag.name}.`;
  return {
    title,
    description,
    alternates: { canonical: `/tag/${slug}` },
    ...(slug === SAMPLE_TAG_SLUG ? { robots: { index: false, follow: true } } : {}),
    openGraph: await pageOpenGraph({ title, description, path: `/tag/${slug}` }),
  };
}

async function Articles({ slug, searchParams }: { slug: string; searchParams: PageProps<"/tag/[slug]">["searchParams"] }) {
  const page = parsePage((await searchParams).page);
  const data = await getTagPage(slug, page);
  if (!data) return null;
  return (
    <ArticleListing
      articles={data.articles}
      page={page}
      pages={data.pages}
      makeHref={(p) => (p === 1 ? `/tag/${slug}` : `/tag/${slug}?page=${p}`)}
      empty="Nothing I’ve published carries this tag yet."
    />
  );
}

export default async function TagPage({ params, searchParams }: PageProps<"/tag/[slug]">) {
  const { slug } = await params;
  const data = await getTagPage(slug, 1);
  // Tags that only appear on drafts are not public.
  if (!data || data.total === 0) notFound();
  return (
    <>
      <ListingHeader eyebrow="Tag" title={`#${data.tag.name}`} description={data.tag.description} aside={plural(data.total, "article")} />
      <Suspense fallback={<ListingSkeleton />}>
        <Articles slug={slug} searchParams={searchParams} />
      </Suspense>
    </>
  );
}
