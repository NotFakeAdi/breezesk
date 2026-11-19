/**
 * Sample content for `npm run db:seed -- --demo`: 18 articles, three per
 * category (roughly 200, 400 and 1,000 words), plus the generated images.
 */
import { MARKETS_ARTICLES, RESEARCH_ARTICLES } from "./articles-markets";
import { PERSPECTIVES_ARTICLES, PHILOSOPHY_ARTICLES } from "./articles-ideas";
import { DISCOVERIES_ARTICLES, JOURNAL_ARTICLES } from "./articles-notes";
import type { DemoArticle } from "./helpers";

export const DEMO_ARTICLES: DemoArticle[] = [
  ...MARKETS_ARTICLES,
  ...PHILOSOPHY_ARTICLES,
  ...DISCOVERIES_ARTICLES,
  ...RESEARCH_ARTICLES,
  ...PERSPECTIVES_ARTICLES,
  ...JOURNAL_ARTICLES,
];

export { DEMO_IMAGES, DEMO_IMAGE_KEYS, demoImageSvg, type ImageKey } from "./images";
export { sampleNotice, type DemoArticle, type DemoKit } from "./helpers";
