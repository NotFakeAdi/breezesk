import type { Metadata } from "next";
import { HomeSections } from "@/components/site/home/HomeSections";
import { getHomepageSections } from "@/lib/public/queries";
import { absoluteUrl, jsonLdString } from "@/lib/public/site";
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
  const home = absoluteUrl("/");
  const profiles = social.links.filter((l) => l.url.startsWith("https://")).map((l) => l.url);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${home}#website`,
        name: general.siteName,
        alternateName: general.tagline || undefined,
        description: general.description,
        url: home,
        inLanguage: "en",
        // A one-person publication: the publisher is the author.
        publisher: { "@id": `${home}#author` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${absoluteUrl("/search")}?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Person",
        "@id": `${home}#author`,
        name: general.authorName || general.siteName,
        url: absoluteUrl("/about"),
        image: absoluteUrl("/apple-icon.png"),
        ...(profiles.length ? { sameAs: profiles } : {}),
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <HomeSections sections={sections} />
    </>
  );
}
