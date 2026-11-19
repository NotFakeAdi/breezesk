import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatDate, plural, roman } from "@/lib/format";
import { parseSectionConfig, type HomepageSection } from "@/lib/homepage/schema";
import {
  getArticlesByIds,
  getCategories,
  getFeaturedArticle,
  getLatestArticles,
  getMedia,
  getPublicStats,
  type ArticleCard as Card,
} from "@/lib/public/queries";
import { getSiteSettings } from "@/lib/settings";
import { ArticleCard, ArticleGrid, SectionHeading } from "../ArticleCard";
import { Reveal } from "../client";

/**
 * Renders the configurable homepage sections in order. Articles shown by an
 * earlier section are excluded from later automatic sections, so the page
 * never repeats itself.
 */
export async function HomeSections({ sections }: { sections: HomepageSection[] }) {
  const shown = new Set<string>();
  const out: ReactNode[] = [];
  let first = true;

  for (const section of sections) {
    const node = await renderSection(section, shown, first);
    if (node) {
      out.push(<div key={section.id}>{node}</div>);
      first = false;
    }
  }

  if (!out.length) return <EmptyMagazine />;
  return <>{out}</>;
}

async function renderSection(section: HomepageSection, shown: Set<string>, isFirst: boolean): Promise<ReactNode> {
  switch (section.type) {
    case "masthead": {
      const config = parseSectionConfig("masthead", section.config);
      return <Masthead intro={config.intro} showIssueLine={config.showIssueLine} />;
    }

    case "categories": {
      const categories = await getCategories();
      if (!categories.length) return null;
      return (
        <section aria-label={section.title || "Sections"} className="container-page">
          <ul className="-mx-[var(--gutter)] flex overflow-x-auto border-b border-ink px-[var(--gutter)] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {categories.map((c, i) => (
              <li key={c.id} className={`shrink-0 border-rule-soft ${i ? "border-l" : ""}`}>
                <Link
                  href={`/category/${c.slug}`}
                  className={`group flex items-baseline gap-1.5 py-3 px-4 sm:px-5 ${i ? "" : "pl-0! sm:pl-0"}`}
                >
                  <span className="label text-ink transition-colors group-hover:text-accent">{c.name}</span>
                  <sup className="meta tabular">{c.count}</sup>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      );
    }

    case "featured": {
      const config = parseSectionConfig("featured", section.config);
      const card = await getFeaturedArticle(config.articleId);
      if (!card || shown.has(card.id)) return null;
      shown.add(card.id);
      return (
        <section aria-label={section.title || "Featured"} className="container-page mt-12 md:mt-16">
          {section.title ? <p className="label mb-5 text-muted">{section.title}</p> : null}
          <Reveal>
            <ArticleCard card={card} variant="lead" preload={isFirst || section.position < 3} />
          </Reveal>
        </section>
      );
    }

    case "grid": {
      const config = parseSectionConfig("grid", section.config);
      const cards = await getLatestArticles({ limit: config.count, categoryId: config.categoryId, excludeIds: [...shown] });
      if (!cards.length) return null;
      cards.forEach((c) => shown.add(c.id));
      const categoryHref = config.categoryId ? cards[0]?.category?.slug : null;
      return (
        <section className="container-page mt-20 md:mt-28">
          <SectionHeading
            title={section.title || "Latest"}
            href={categoryHref ? `/category/${categoryHref}` : "/archive"}
            linkLabel={categoryHref ? "More in this section" : "The archive"}
          />
          <ArticleGrid cards={cards} />
        </section>
      );
    }

    case "list": {
      const config = parseSectionConfig("list", section.config);
      const cards = await getLatestArticles({ limit: config.count, excludeIds: [...shown] });
      if (!cards.length) return null;
      cards.forEach((c) => shown.add(c.id));
      return (
        <section className="container-page mt-20 md:mt-28">
          <SectionHeading title={section.title || "Recent writings"} href="/archive" linkLabel="Everything" />
          <div className="border-t-0">
            {cards.map((card, i) => (
              <ArticleCard key={card.id} card={card} variant="row" index={i + 1} />
            ))}
          </div>
        </section>
      );
    }

    case "collection": {
      const config = parseSectionConfig("collection", section.config);
      const cards = await getArticlesByIds(config.articleIds);
      if (!cards.length) return null;
      cards.forEach((c) => shown.add(c.id));
      return (
        <section className="mt-20 bg-paper-2 py-16 md:mt-28 md:py-20">
          <div className="container-page grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="label text-muted">Collection</p>
              <h2 className="headline mt-3 text-4xl md:text-5xl">{section.title || "Selected writing"}</h2>
              {config.description ? <p className="mt-4 max-w-sm font-serif text-lg leading-relaxed text-ink-2">{config.description}</p> : null}
            </div>
            <div className="grid gap-10 sm:grid-cols-2 lg:col-span-8">
              {cards.map((card) => (
                <ArticleCard key={card.id} card={card} />
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "category": {
      const config = parseSectionConfig("category", section.config);
      if (!config.categoryId) return null;
      const cards = await getLatestArticles({ limit: config.count, categoryId: config.categoryId, excludeIds: [...shown] });
      if (!cards.length) return null;
      cards.forEach((c) => shown.add(c.id));
      const category = cards[0].category;
      const [lead, ...rest] = cards;
      return (
        <section className="container-page mt-20 md:mt-28">
          <SectionHeading
            title={section.title || category?.name || "Section"}
            href={category ? `/category/${category.slug}` : undefined}
            linkLabel="More in this section"
          />
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ArticleCard card={lead} />
            </div>
            <div className="space-y-8 lg:col-span-5 lg:border-l lg:border-rule-soft lg:pl-10">
              {rest.map((card) => (
                <ArticleCard key={card.id} card={card} variant="compact" />
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "quote": {
      const config = parseSectionConfig("quote", section.config);
      if (!config.text) return null;
      return (
        <section className="container-page mt-20 md:mt-28">
          <Reveal>
            <figure className="border-y border-ink py-14 text-center md:py-20">
              <blockquote>
                <p className="headline mx-auto max-w-5xl text-[2rem] italic leading-[1.1] sm:text-5xl lg:text-[4rem]">
                  “{config.text}”
                </p>
              </blockquote>
              {config.attribution ? <figcaption className="label mt-8 text-muted">— {config.attribution}</figcaption> : null}
            </figure>
          </Reveal>
        </section>
      );
    }

    case "about": {
      const config = parseSectionConfig("about", section.config);
      const { about, general } = await getSiteSettings();
      const portrait = await getMedia(about.portraitId);
      const text = config.text || about.intro;
      if (!text) return null;
      return (
        <section className="container-page mt-20 md:mt-28">
          <div className="grid gap-8 border-t border-ink pt-6 md:grid-cols-12">
            <p className="label md:col-span-3">{section.title || "About"}</p>
            <div className="md:col-span-6">
              <p className="headline text-[1.9rem] leading-[1.15] md:text-[2.5rem]">{text}</p>
              <Link href="/about" className="label link-underline mt-6 inline-block">
                {config.linkLabel || `More about ${general.siteName}`} →
              </Link>
            </div>
            {portrait ? (
              <div className="md:col-span-3">
                <Image
                  src={portrait.url}
                  alt={portrait.alt}
                  width={portrait.width ?? 800}
                  height={portrait.height ?? 1000}
                  sizes="(min-width: 768px) 22vw, 60vw"
                  className="aspect-[4/5] w-full max-w-xs object-cover grayscale"
                />
              </div>
            ) : null}
          </div>
        </section>
      );
    }
  }
}

async function Masthead({ intro, showIssueLine }: { intro: string; showIssueLine: boolean }) {
  const [{ general }, stats, categories] = await Promise.all([getSiteSettings(), getPublicStats(), getCategories()]);
  const firstYear = stats.first ? new Date(stats.first).getUTCFullYear() : null;
  const latestYear = stats.latest ? new Date(stats.latest).getUTCFullYear() : null;
  const volume = firstYear && latestYear ? latestYear - firstYear + 1 : 1;

  return (
    <section className="container-page pt-5 md:pt-8" aria-labelledby="masthead-title">
      {showIssueLine ? (
        <div className="meta flex items-center justify-between gap-4 border-b border-ink pb-2.5">
          <span className="tabular">
            Vol. {roman(volume)} — No. {stats.total}
          </span>
          <span className="hidden sm:inline">An independent magazine</span>
          <span className="tabular">{stats.latest ? `Updated ${formatDate(stats.latest, "short")}` : "First issue forthcoming"}</span>
        </div>
      ) : null}
      <h1
        id="masthead-title"
        className="masthead-wordmark select-none font-sans font-extrabold uppercase text-ink"
        aria-label={general.siteName}
        style={{ ["--chars" as string]: Math.max(4, general.siteName.length) }}
      >
        <span aria-hidden className="block animate-fade-up">
          {general.siteName}
        </span>
      </h1>
      <div className="grid gap-6 border-t border-ink pt-5 md:grid-cols-12">
        <p className="headline text-[1.55rem] leading-[1.2] md:col-span-8 md:text-[2.15rem] lg:col-span-7">
          {intro || general.tagline}
        </p>
        <p className="meta md:col-span-4 md:col-start-9 md:text-right lg:col-start-10 lg:col-span-3">
          {plural(stats.total, "article")} · {plural(categories.length, "section")}
          <br />
          <Link href="/about" className="link-underline text-ink">
            About the magazine →
          </Link>
        </p>
      </div>
    </section>
  );
}

function EmptyMagazine() {
  return (
    <section className="container-page py-32 text-center">
      <p className="label text-muted">Coming soon</p>
      <p className="headline mt-4 text-5xl">The first issue is being written.</p>
    </section>
  );
}

export type { Card };
