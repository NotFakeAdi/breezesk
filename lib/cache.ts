/**
 * Cache tags for public content. Public data functions tag themselves with
 * these; admin mutations invalidate them via `lib/revalidate.ts`.
 */
export const TAGS = {
  /** Anything that lists or renders articles (home, archives, feeds, sitemap). */
  articles: "articles",
  article: (id: string) => `article:${id}`,
  taxonomy: "taxonomy",
  settings: "settings",
  homepage: "homepage",
  media: "media",
  analytics: "analytics",
  /** Trading journal: trades, accounts, reviews and journal settings. */
  journal: "journal",
} as const;
