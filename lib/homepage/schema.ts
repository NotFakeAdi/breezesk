import { z } from "zod";

/**
 * Configurable homepage sections. Each row in `homepage_sections` has a
 * `type` and a `config` validated by the matching schema below. The public
 * homepage renders enabled sections in `position` order. Client-safe.
 */

const uuid = z.uuid();

export const SECTION_SCHEMAS = {
  masthead: z.object({
    intro: z.string().trim().max(400).default(""),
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
    linkLabel: z.string().trim().max(40).default("More about BreezeSK"),
  }),
} as const;

export type SectionType = keyof typeof SECTION_SCHEMAS;
export const SECTION_TYPES = Object.keys(SECTION_SCHEMAS) as SectionType[];

export type SectionConfig<T extends SectionType> = z.infer<(typeof SECTION_SCHEMAS)[T]>;

export const SECTION_META: Record<SectionType, { label: string; description: string; defaultTitle: string }> = {
  masthead: {
    label: "Masthead & introduction",
    description: "Oversized wordmark with a short introduction to the publication.",
    defaultTitle: "",
  },
  categories: {
    label: "Category navigation",
    description: "A strip linking to every category, in your chosen order.",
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
};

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
  { type: "masthead", title: "", config: { showIssueLine: true } },
  { type: "categories", title: "Sections", config: {} },
  { type: "featured", title: "Featured", config: {} },
  { type: "grid", title: "Latest", config: { count: 6 } },
  {
    type: "quote",
    title: "",
    config: {
      text: "The market is a mirror. Most of what we call analysis is learning to see ourselves more clearly in it.",
      attribution: "BreezeSK",
    },
  },
  { type: "list", title: "Recent writings", config: { count: 8 } },
  { type: "about", title: "About", config: {} },
];
