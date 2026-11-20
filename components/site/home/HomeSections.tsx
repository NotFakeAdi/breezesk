import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatDate, plural, roman } from "@/lib/format";
import { parseSectionConfig, SECTION_META, type HomepageSection, type SectionConfig } from "@/lib/homepage/schema";
import {
  getArticlesByIds,
  getCategories,
  getFeaturedArticle,
  getLatestArticles,
  getMedia,
  getMostRead,
  getPopularTags,
  getPublicStats,
  type ArticleCard as Card,
} from "@/lib/public/queries";
import { absoluteUrl } from "@/lib/public/site";
import { getSiteSettings } from "@/lib/settings";
import { SOCIAL_LABELS } from "@/lib/settings/schema";
import { RisingHeadline } from "../Accent";
import { DiscordPresence } from "../DiscordPresence";
import { ArticleCard, ArticleGrid, SectionHeading } from "../ArticleCard";
import { Reveal } from "../client";
import { Faq } from "../Faq";
import { SpotifyNowPlaying } from "../SpotifyNowPlaying";
import { TwoTone } from "../TwoTone";
import { DigitField } from "./DigitField";
import { CopyField, CountUp, ScrollFillText, Tape, type TapeItem } from "./motion";

/** Large two-tone heading used by the display sections (numbers, most read, follow). */
const DISPLAY_HEADING = "headline max-w-4xl text-[2.35rem] leading-[1.02] sm:text-5xl lg:text-[4rem]";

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
      return config.style === "wordmark" ? (
        <WordmarkMasthead intro={config.intro} showIssueLine={config.showIssueLine} />
      ) : (
        <Hero config={config} />
      );
    }

    case "categories":
      // Retired: the header already lists every section, so a second strip
      // under the hero only repeated it. Kept as a type so saved layouts parse.
      return null;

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
              <TwoTone text={section.title || "Selected writing"} className="headline mt-3 text-4xl md:text-5xl" />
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
                <p className="headline voice-italic mx-auto max-w-5xl text-[2rem] leading-[1.1] sm:text-5xl lg:text-[4rem]">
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
          <div className="scroll-reveal grid gap-8 border-t border-ink pt-6 md:grid-cols-12">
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

    case "ticker": {
      const config = parseSectionConfig("ticker", section.config);
      const [categories, tags] = await Promise.all([
        config.source === "tags" ? [] : getCategories(),
        config.source === "categories" ? [] : getPopularTags(config.count),
      ]);
      // Sections with articles first; an empty magazine still lists its sections.
      const withArticles = categories.filter((c) => c.count > 0);
      const sections = withArticles.length ? withArticles : categories;
      let items: TapeItem[] = [
        ...sections.map((c) => ({ href: `/category/${c.slug}`, label: c.name, count: c.count, kind: "section" as const })),
        ...tags.map((t) => ({ href: `/tag/${t.slug}`, label: t.name, count: t.count, kind: "tag" as const })),
      ].slice(0, config.count);
      // "Tags only" on a magazine with no tags yet falls back to the sections.
      if (!items.length && config.source === "tags") {
        items = (await getCategories()).map((c) => ({ href: `/category/${c.slug}`, label: c.name, count: c.count, kind: "section" }));
      }
      if (!items.length) return null;
      return <Tape items={items} label={section.title || "Topics"} />;
    }

    case "statement": {
      const config = parseSectionConfig("statement", section.config);
      if (!config.text) return null;
      return (
        <section aria-label={config.kicker || "Statement"} className="container-page mt-20 md:mt-28">
          <div className="grid gap-6 border-t border-ink pt-6 md:grid-cols-12">
            <p className="label flex items-center gap-2.5 md:col-span-3">
              <span aria-hidden className="size-1.5 bg-accent" />
              {config.kicker || "Statement"}
            </p>
            <ScrollFillText
              text={config.text}
              className="font-sans text-[2.1rem] font-bold leading-[1.04] tracking-[-0.035em] text-ink text-balance sm:text-5xl md:col-span-9 lg:text-[4.25rem]"
            />
          </div>
        </section>
      );
    }

    case "numbers": {
      const config = parseSectionConfig("numbers", section.config);
      const [stats, categories] = await Promise.all([getPublicStats(), getCategories()]);
      if (!stats.total) return null;
      const firstYear = stats.first ? new Date(stats.first).getUTCFullYear() : null;
      const hours = stats.minutes >= 120;
      const figures = [
        { value: stats.total, label: stats.total === 1 ? "Story published" : "Stories published", note: firstYear ? `Since ${firstYear}` : "" },
        {
          value: categories.filter((c) => c.count > 0).length,
          label: "Sections",
          note: `${plural(categories.length, "section")} in all`,
        },
        { value: stats.words, label: "Words written", note: `About ${Math.round(stats.words / stats.total).toLocaleString("en-GB")} a story` },
        {
          value: hours ? Math.round(stats.minutes / 60) : stats.minutes,
          label: hours ? "Hours of reading" : "Minutes of reading",
          note: "At a steady reading pace",
        },
      ];
      return (
        <section className="container-page mt-20 md:mt-28">
          <div className="scroll-reveal grid gap-6 border-t border-ink pt-6 lg:grid-cols-12">
            <TwoTone text={section.title || SECTION_META.numbers.defaultTitle} className={`${DISPLAY_HEADING} lg:col-span-8`} />
            {config.intro ? (
              <p className="max-w-md font-serif text-lg leading-snug text-ink-2 lg:col-span-4 lg:self-end">{config.intro}</p>
            ) : null}
          </div>
          <dl className="mt-12 grid grid-cols-2 gap-y-10 lg:grid-cols-4">
            {figures.map((f, i) => (
              <div
                key={f.label}
                className={`scroll-reveal flex flex-col-reverse gap-3 pr-4 ${i % 2 ? "border-l border-rule-soft pl-5 sm:pl-8" : ""} ${
                  i > 0 ? "lg:border-l lg:border-rule-soft lg:pl-8" : ""
                }`}
              >
                <dt>
                  <span className="label flex items-center gap-2 text-ink">
                    <span aria-hidden className="size-1.5 bg-accent" />
                    {f.label}
                  </span>
                  {f.note ? <span className="meta mt-1.5 block normal-case tracking-normal">{f.note}</span> : null}
                </dt>
                <dd>
                  <CountUp
                    value={f.value}
                    className="accent-fade block font-sans text-[2.6rem] font-extrabold leading-none tracking-[-0.05em] sm:text-6xl lg:text-[5.25rem]"
                  />
                </dd>
              </div>
            ))}
          </dl>
          <p className="meta mt-10 border-t border-rule-soft pt-3 normal-case tracking-normal">
            Counted from the published archive and updated as new pieces go live.
          </p>
        </section>
      );
    }

    case "popular": {
      const config = parseSectionConfig("popular", section.config);
      const cards = await getMostRead(config.days, config.count);
      if (!cards.length) return null;
      const period = { 7: "the last week", 30: "the last 30 days", 90: "the last three months", 365: "the last year" }[config.days];
      return (
        <section className="container-page mt-20 md:mt-28">
          <div className="scroll-reveal border-t border-ink pt-6">
            <TwoTone text={section.title || SECTION_META.popular.defaultTitle} className={DISPLAY_HEADING} />
          </div>
          <table className="mt-10 w-full border-collapse text-left">
            <caption className="sr-only">Most-read articles over {period}, ranked</caption>
            <thead>
              <tr className="meta border-b border-ink">
                <th scope="col" className="w-14 pb-3 font-normal md:w-24">
                  Rank
                </th>
                <th scope="col" className="pb-3 font-normal">
                  Story
                </th>
                <th scope="col" className="hidden pb-3 font-normal md:table-cell">
                  Section
                </th>
                <th scope="col" className="hidden pb-3 text-right font-normal sm:table-cell">
                  Read
                </th>
              </tr>
            </thead>
            <tbody>
              {cards.map((card, i) => (
                <tr key={card.id} className="scroll-reveal group relative border-b border-rule-soft transition-colors hover:bg-paper-2">
                  <td className="py-5 align-baseline md:py-6">
                    <span className="font-mono text-[1.35rem] leading-none tabular text-muted transition-colors group-hover:text-accent md:text-[2rem]">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </td>
                  <td className="py-5 pr-4 align-baseline md:py-6">
                    <Link
                      href={`/articles/${card.slug}`}
                      className="voice-title text-[1.3rem] leading-snug text-ink after:absolute after:inset-0 md:text-[1.65rem]"
                    >
                      {card.title}
                    </Link>
                    <p className="meta mt-1.5 md:hidden">
                      {[card.category?.name, `${card.readingMinutes} min`].filter(Boolean).join(" · ")}
                    </p>
                  </td>
                  <td className="label hidden py-5 pr-4 align-baseline text-ink-2 md:table-cell md:py-6">{card.category?.name ?? "—"}</td>
                  <td className="meta hidden py-5 text-right align-baseline sm:table-cell md:py-6">{card.readingMinutes} min</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="meta mt-4 normal-case tracking-normal">Ranked by reads over {period}. Counted without cookies or tracking.</p>
        </section>
      );
    }

    case "faq": {
      const config = parseSectionConfig("faq", section.config);
      const { about } = await getSiteSettings();
      const items = about.faq.slice(0, config.count);
      if (!items.length) return null;
      return (
        <div className="container-page mt-20 md:mt-28">
          <Faq title={section.title || about.faqTitle} items={items} id="home-questions" />
          {about.faq.length > items.length ? (
            <Link href="/about#questions" className="label link-underline mt-6 inline-block md:ml-[33.4%]">
              All questions →
            </Link>
          ) : null}
        </div>
      );
    }

    case "follow": {
      const config = parseSectionConfig("follow", section.config);
      const { social } = await getSiteSettings();
      const links = config.showSocial ? social.links.filter((l) => l.platform !== "email") : [];
      return (
        <section
          data-flush-footer
          className="relative isolate mt-20 overflow-hidden bg-[linear-gradient(135deg,color-mix(in_oklab,var(--accent)_30%,#05081c)_0%,color-mix(in_oklab,var(--accent)_75%,#05081c)_55%,var(--accent)_100%)] text-paper md:mt-28"
        >
          <div className="scroll-reveal container-page grid gap-12 py-16 md:py-24 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <TwoTone
                text={section.title || SECTION_META.follow.defaultTitle}
                className="headline text-[2.5rem] leading-[1] sm:text-6xl lg:text-[4.5rem]"
                quietClassName="text-paper/45"
              />
              <p className="mt-6 max-w-xl font-serif text-xl leading-snug text-paper/80 md:text-[1.4rem]">
                {config.text || "New pieces land in your feed reader the moment I publish them. No account, no inbox, no tracking."}
              </p>
              <ul className="meta mt-8 flex flex-wrap gap-x-6 gap-y-2 text-paper/70">
                {["No account", "No algorithm", "Every new piece"].map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <span aria-hidden className="text-paper">
                      ✓
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-5 lg:self-end">
              <p className="label mb-3 text-paper/60">RSS feed</p>
              <CopyField value={absoluteUrl("/feed.xml")} label="RSS feed address" />
              <p className="mt-3 text-[0.8125rem] leading-snug text-paper/55">
                Paste it into any feed reader: Feedly, Inoreader, Reeder, NetNewsWire.
              </p>
              {links.length ? (
                <p className="mt-8 flex flex-wrap items-baseline gap-x-5 gap-y-2 border-t border-paper/15 pt-5">
                  <span className="label text-paper/60">Or follow on</span>
                  {links.map((l) => (
                    <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer me" className="label link-underline text-paper">
                      {SOCIAL_LABELS[l.platform]} ↗
                    </a>
                  ))}
                </p>
              ) : null}
            </div>
          </div>
        </section>
      );
    }
  }
}

/**
 * The opening: an issue pill, a large tight headline with one phrase in the
 * accent colour, and a standfirst, over a faint field of golden-ratio digits.
 */
async function Hero({ config }: { config: SectionConfig<"masthead"> }) {
  const [{ general, social }, stats] = await Promise.all([getSiteSettings(), getPublicStats()]);
  const firstYear = stats.first ? new Date(stats.first).getUTCFullYear() : null;
  const latestYear = stats.latest ? new Date(stats.latest).getUTCFullYear() : null;
  const volume = firstYear && latestYear ? latestYear - firstYear + 1 : 1;
  const intro = config.intro || general.description;
  const headline = config.headline || general.tagline;
  // The intro and presence follow the last headline word in.
  const after = (step: number) => ({ animationDelay: `${120 + headline.split(/\s+/).length * 55 + step * 140}ms` });

  return (
    <section
      aria-labelledby="masthead-title"
      className="relative isolate flex min-h-[calc(100svh-3.5rem)] flex-col overflow-hidden md:min-h-[calc(100svh-4rem)]"
    >
      <DigitField />
      <div className="container-page relative flex flex-1 flex-col items-center justify-center py-14 text-center">
        {config.showIssueLine ? (
          <p className="pill animate-fade-up">
            {stats.latest ? <span aria-hidden className="live-dot" /> : null}
            <span className="tabular">
              {stats.latest
                ? `Vol. ${roman(volume)} · No. ${stats.total} · Updated ${formatDate(stats.latest, "short")}`
                : "First issue forthcoming"}
            </span>
          </p>
        ) : null}
        <h1
          id="masthead-title"
          className="display mt-7 max-w-5xl text-ink text-[clamp(2.6rem,min(7.4vw,10.5svh),6.25rem)]"
        >
          <RisingHeadline text={headline} />
        </h1>
        {intro ? (
          <p
            className="mt-6 max-w-2xl animate-fade-up text-balance font-serif text-[1.2rem] leading-snug text-ink-2 md:text-[1.4rem]"
            style={after(0)}
          >
            {intro}
          </p>
        ) : null}
        {social.discordId || social.showSpotify ? (
          // `empty:hidden`: the Spotify pill renders nothing until there is a track.
          <div className="mt-7 flex animate-fade-up flex-wrap items-center justify-center gap-3 empty:hidden" style={after(1)}>
            {social.discordId ? <DiscordPresence userId={social.discordId} variant="pill" /> : null}
            {social.showSpotify ? <SpotifyNowPlaying variant="pill" /> : null}
          </div>
        ) : null}
        <span aria-hidden className="scroll-cue mt-10 animate-fade-up" style={after(2)} />
      </div>
    </section>
  );
}

/** The classic opening: an oversized wordmark with an issue line. */
async function WordmarkMasthead({ intro, showIssueLine }: { intro: string; showIssueLine: boolean }) {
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
          <span className="hidden sm:inline">My working notebook</span>
          <span className="tabular inline-flex items-center gap-2.5">
            {stats.latest ? <span aria-hidden className="live-dot" /> : null}
            {stats.latest ? `Updated ${formatDate(stats.latest, "short")}` : "First issue forthcoming"}
          </span>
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
        <p className="headline text-[1.55rem] leading-[1.2] md:col-span-8 md:text-[2.15rem] lg:col-span-7">{intro || general.tagline}</p>
        <p className="meta md:col-span-4 md:col-start-9 md:text-right lg:col-start-10 lg:col-span-3">
          {plural(stats.total, "article")} · {plural(categories.length, "section")}
          <br />
          <Link href="/about" className="link-underline text-ink">
            About me →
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
      <p className="headline mt-4 text-5xl">I’m writing the first issue.</p>
    </section>
  );
}

export type { Card };
