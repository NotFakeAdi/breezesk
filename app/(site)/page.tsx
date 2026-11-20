import type { Metadata } from "next";
import { HomeSections } from "@/components/site/home/HomeSections";
import { getHomepageSections } from "@/lib/public/queries";
import { absoluteUrl } from "@/lib/public/site";
import { getSiteSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const { general } = await getSiteSettings();
  return {
    alternates: {
      canonical: "/",
      types: { "application/rss+xml": [{ url: "/feed.xml", title: general.siteName }] },
    },
  };
}

export default async function HomePage() {
  const [sections, { general, social }] = await Promise.all([getHomepageSections(), getSiteSettings()]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: general.siteName,
    description: general.description,
    url: absoluteUrl("/"),
    // A one-person publication: the publisher is the author.
    publisher: {
      "@type": "Person",
      name: general.authorName || general.siteName,
      sameAs: social.links.filter((l) => l.url.startsWith("https://")).map((l) => l.url),
    },
    potentialAction: {
      "@type": "SearchAction",
      target: `${absoluteUrl("/search")}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <HomeSections sections={sections} />
    </>
  );
}
