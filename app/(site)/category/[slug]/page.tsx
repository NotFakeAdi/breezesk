import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleListing, ListingHeader, ListingSkeleton } from "@/components/site/Listing";
import { parsePage } from "@/components/site/Pagination";
import { plural } from "@/lib/format";
import { getCategories, getCategoryPage } from "@/lib/public/queries";
import { absoluteUrl, breadcrumbJsonLd, jsonLdString, pageOpenGraph } from "@/lib/public/site";
import { getSiteSettings } from "@/lib/settings";

/**
 * The slug is resolved before rendering (not streamed behind Suspense) so an
 * unknown slug returns a real 404 status instead of a soft 404. Known slugs
 * are prerendered by generateStaticParams, so this only affects new URLs.
 */
export const instant = false;

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.length ? categories.map((c) => ({ slug: c.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCategoryPage(slug, 1);
  // Next adds the noindex tag to 404s itself.
  if (!data) return { title: "Page not found" };
  const description = data.category.description || `My writing on ${data.category.name}.`;
  return {
    title: data.category.name,
    description,
    alternates: { canonical: `/category/${slug}` },
    openGraph: await pageOpenGraph({ title: data.category.name, description, path: `/category/${slug}` }),
  };
}

async function Articles({ slug, searchParams }: { slug: string; searchParams: PageProps<"/category/[slug]">["searchParams"] }) {
  const page = parsePage((await searchParams).page);
  const data = await getCategoryPage(slug, page);
  if (!data) return null;
  return (
    <ArticleListing
      articles={data.articles}
      page={page}
      pages={data.pages}
      makeHref={(p) => (p === 1 ? `/category/${slug}` : `/category/${slug}?page=${p}`)}
      empty="I haven’t published anything in this section yet."
    />
  );
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  const { slug } = await params;
  const [data, { general }] = await Promise.all([getCategoryPage(slug, 1), getSiteSettings()]);
  if (!data) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: data.category.name,
        description: data.category.description || undefined,
        url: absoluteUrl(`/category/${slug}`),
        isPartOf: { "@type": "WebSite", name: general.siteName, url: absoluteUrl("/") },
      },
      breadcrumbJsonLd([
        { name: general.siteName, path: "/" },
        { name: data.category.name, path: `/category/${slug}` },
      ]),
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <ListingHeader
        eyebrow="Section"
        title={data.category.name}
        description={data.category.description}
        aside={plural(data.total, "article")}
      />
      <Suspense fallback={<ListingSkeleton />}>
        <Articles slug={slug} searchParams={searchParams} />
      </Suspense>
    </>
  );
}
