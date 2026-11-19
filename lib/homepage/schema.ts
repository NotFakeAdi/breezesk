import { z } from "zod";

/**
 * Configurable homepage sections. Each row in `homepage_sections` has a
 * `type` and a `config` validated by the matching schema below. The public
 * homepage renders enabled sections in `position` order. Client-safe.
 */

const uuid = z.uuid();

/** Default hero copy: short, and in the author's own voice. */
export const HERO_HEADLINE = "I write about markets, ideas and *the examined life.*";
export const HERO_INTRO = "Market notes, philosophy and a working journal. Written slowly, in my own words.";

export const SECTION_SCHEMAS = {
  masthead: z.object({
    /** "hero": centred headline over the golden-ratio field. "wordmark": the oversized name. */
    style: z.enum(["hero", "wordmark"]).default("hero"),
    /** Hero headline. Wrap words in *asterisks* to set them in the accent colour. Empty = the tagline. */
    headline: z.string().trim().max(160).default(HERO_HEADLINE),
    intro: z.string().trim().max(400).default(HERO_INTRO),
    showIssueLine: z.boolean().default(true),
  }),
  categories: z.object({}),
  featured: z.object({
    /** null = the most recent article marked "featured" (falls back to the latest article). */
    articleId: uuid.nullable().default(null),
  }),
  grid: z.object({
    count: z.number().int().min(3).max(12).default(6),
    categoryId: uuid.nullable().default(null),
  }),
  list: z.object({
    count: z.number().int().min(3).max(20).default(8),
  }),
  collection: z.object({
    description: z.string().trim().max(400).default(""),
    articleIds: z.array(uuid).max(12).default([]),
  }),
  category: z.object({
    categoryId: uuid.nullable().default(null),
    count: z.number().int().min(2).max(8).default(4),
  }),
  quote: z.object({
    text: z.string().trim().max(500).default(""),
    attribution: z.string().trim().max(120).default(""),
  }),
  about: z.object({
    text: z.string().trim().max(800).default(""),
    linkLabel: z.string().trim().max(40).default("More about me"),
  }),
  ticker: z.object({
    source: z.enum(["both", "categories", "tags"]).default("both"),
    count: z.number().int().min(4).max(40).default(20),
  }),
  numbers: z.object({
    intro: z.string().trim().max(240).default(""),
  }),
  statement: z.object({
    kicker: z.string().trim().max(60).default(""),
    text: z.string().trim().max(280).default(""),
  }),
  popular: z.object({
    count: z.number().int().min(3).max(10).default(5),
    days: z.union([z.literal(7), z.literal(30), z.literal(90), z.literal(365)]).default(30),
  }),
  faq: z.object({
    count: z.number().int().min(1).max(20).default(6),
  }),
  follow: z.object({
    text: z.string().trim().max(300).default(""),
    showSocial: z.boolean().default(true),
  }),
} as const;

export type SectionType = keyof typeof SECTION_SCHEMAS;
export const SECTION_TYPES = Object.keys(SECTION_SCHEMAS) as SectionType[];

export type SectionConfig<T extends SectionType> = z.infer<(typeof SECTION_SCHEMAS)[T]>;

export const SECTION_META: Record<SectionType, { label: string; description: string; defaultTitle: string }> = {
  masthead: {
    label: "Hero & masthead",
    description: "The opening: a large headline over a faint field of golden-ratio digits, or the oversized wordmark.",
    defaultTitle: "",
  },
  categories: {
    label: "Category navigation (retired)",
    description: "No longer shown: the header already lists every section. Safe to delete.",
    defaultTitle: "Sections",
  },
  featured: {
    label: "Featured story",
    description: "One lead article, large. Pick an article or use the latest featured one.",
    defaultTitle: "Featured",
  },
  grid: {
    label: "Article grid",
    description: "Three-column editorial grid of recent articles, optionally from one category.",
    defaultTitle: "Latest",
  },
  list: {
    label: "Recent writings",
    description: "A compact, numbered index of recent pieces.",
    defaultTitle: "Recent writings",
  },
  collection: {
    label: "Curated collection",
    description: "A hand-picked set of articles with a title and short description.",
    defaultTitle: "Collection",
  },
  category: {
    label: "Category spotlight",
    description: "Recent articles from a single category.",
    defaultTitle: "",
  },
  quote: {
    label: "Editorial quote",
    description: "A large typographic quote — a line you want readers to sit with.",
    defaultTitle: "",
  },
  about: {
    label: "About",
    description: "A short introduction to you, linking to the About page.",
    defaultTitle: "About",
  },
  ticker: {
    label: "Topic tape",
    description: "A slow ribbon of your sections and most-used tags, like a market tape. Readers can pause it.",
    defaultTitle: "",
  },
  numbers: {
    label: "By the numbers",
    description: "Large figures counted from what you have published: stories, sections, words and reading time.",
    defaultTitle: "By the numbers. Counted, not claimed.",
  },
  statement: {
    label: "Statement",
    description: "One large sentence that fills in, word by word, as the reader scrolls.",
    defaultTitle: "",
  },
  popular: {
    label: "Most read",
    description: "A ranked table of the most-read articles over a recent period. Hidden until there are reads.",
    defaultTitle: "Most read. What readers keep coming back to.",
  },
  faq: {
    label: "Questions",
    description: "The questions and answers from your About page, as an accordion.",
    defaultTitle: "Questions, answered.",
  },
  follow: {
    label: "Follow band",
    description: "A full-width black band inviting readers to follow, with a one-click copy of the RSS address.",
    defaultTitle: "Read it as I write it. No algorithm in between.",
  },
};

/**
 * Splits a heading into a lead and a quieter follow-on at the first sentence
 * break, so "Most read. What readers return to." can be set in two tones.
 * Headings with a single sentence come back as `[heading, ""]`.
 */
export function splitHeading(heading: string): [string, string] {
  const text = heading.trim();
  const match = /^(.+?[.!?…])\s+(\S.*)$/s.exec(text);
  return match ? [match[1], match[2]] : [text, ""];
}

export type HomepageSection = {
  id: string;
  type: SectionType;
  title: string;
  enabled: boolean;
  position: number;
  config: Record<string, unknown>;
};

export function isSectionType(value: string): value is SectionType {
  return Object.hasOwn(SECTION_SCHEMAS, value);
}

export function parseSectionConfig<T extends SectionType>(type: T, config: unknown): SectionConfig<T> {
  const schema = SECTION_SCHEMAS[type];
  const parsed = schema.safeParse(config ?? {});
  return (parsed.success ? parsed.data : schema.parse({})) as SectionConfig<T>;
}

/** Sections created on first run (and by "Reset to default layout"). */
export const DEFAULT_SECTIONS: { type: SectionType; title: string; config: Record<string, unknown> }[] = [
  {
    type: "masthead",
    title: "",
    config: { style: "hero", headline: HERO_HEADLINE, intro: HERO_INTRO, showIssueLine: true },
  },
  { type: "ticker", title: "", config: { source: "both", count: 20 } },
  { type: "featured", title: "Featured", config: {} },
  { type: "grid", title: "Latest", config: { count: 6 } },
  {
    type: "statement",
    title: "",
    config: {
      kicker: "The idea",
      text: "No hot takes. No noise. Just ideas I’ve tested against the evidence, written slowly enough to be worth your time.",
    },
  },
  { type: "popular", title: SECTION_META.popular.defaultTitle, config: { count: 5, days: 30 } },
  { type: "list", title: "Recent writings", config: { count: 8 } },
  { type: "numbers", title: SECTION_META.numbers.defaultTitle, config: {} },
  { type: "about", title: "About", config: {} },
  { type: "faq", title: SECTION_META.faq.defaultTitle, config: { count: 6 } },
  { type: "follow", title: SECTION_META.follow.defaultTitle, config: { showSocial: true } },
];
