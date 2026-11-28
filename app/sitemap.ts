import type { MetadataRoute } from "next";
import { getCategories, getIndexableArticles, getPopularTags } from "@/lib/public/queries";
import { absoluteUrl, SAMPLE_TAG_SLUG } from "@/lib/public/site";
import { getSiteSettings } from "@/lib/settings";
import { getPublicAccounts, getPublicJournalSettings, getPublicReviews } from "@/lib/journal/server/public";
import { getPublicTradeFacts } from "@/lib/journal/server/facts";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Before launch the site asks not to be indexed, so it lists nothing.
  const { general } = await getSiteSettings();
  if (!general.search.indexable) return [];

  const [articles, categories, allTags] = await Promise.all([getIndexableArticles(), getCategories(), getPopularTags(500)]);
  const tags = allTags.filter((t) => t.slug !== SAMPLE_TAG_SLUG);
  const latest = articles[0]?.modifiedAt;

  const journalSettings = await getPublicJournalSettings();
  const journalUrls: MetadataRoute.Sitemap = [];
  if (journalSettings.publicEnabled) {
    const [forexTrades, cryptoTrades, accounts, reviews] = await Promise.all([
      getPublicTradeFacts({ assetClass: "forex" }),
      getPublicTradeFacts({ assetClass: "crypto" }),
      getPublicAccounts(),
      getPublicReviews(),
    ]);
    journalUrls.push(
      { url: absoluteUrl("/journal"), changeFrequency: "daily", priority: 0.7 },
      { url: absoluteUrl("/journal/forex"), changeFrequency: "daily", priority: 0.6 },
      { url: absoluteUrl("/journal/forex/trades"), changeFrequency: "daily", priority: 0.5 },
      { url: absoluteUrl("/journal/forex/calendar"), changeFrequency: "weekly", priority: 0.3 },
      { url: absoluteUrl("/journal/forex/accounts"), changeFrequency: "weekly", priority: 0.3 },
      { url: absoluteUrl("/journal/crypto"), changeFrequency: "daily", priority: 0.6 },
      { url: absoluteUrl("/journal/crypto/trades"), changeFrequency: "daily", priority: 0.5 },
      { url: absoluteUrl("/journal/crypto/calendar"), changeFrequency: "weekly", priority: 0.3 },
      { url: absoluteUrl("/journal/crypto/accounts"), changeFrequency: "weekly", priority: 0.3 },
      { url: absoluteUrl("/journal/reviews"), changeFrequency: "weekly", priority: 0.4 },
      ...forexTrades.map((t) => ({ url: absoluteUrl(`/journal/forex/trades/${t.slug}`), changeFrequency: "monthly" as const, priority: 0.4 })),
      ...cryptoTrades.map((t) => ({ url: absoluteUrl(`/journal/crypto/trades/${t.slug}`), changeFrequency: "monthly" as const, priority: 0.4 })),
      ...accounts.map((a) => ({ url: absoluteUrl(`/journal/accounts/${a.slug}`), changeFrequency: "weekly" as const, priority: 0.4 })),
      ...reviews.map((r) => ({ url: absoluteUrl(`/journal/reviews/${r.slug}`), changeFrequency: "monthly" as const, priority: 0.4 })),
    );
  }

  return [
    { url: absoluteUrl("/"), lastModified: latest, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/archive"), lastModified: latest, changeFrequency: "daily", priority: 0.6 },
    { url: absoluteUrl("/about"), changeFrequency: "monthly", priority: 0.5 },
    ...categories
      .filter((c) => c.count > 0)
      .map((c) => ({ url: absoluteUrl(`/category/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...tags.map((t) => ({ url: absoluteUrl(`/tag/${t.slug}`), changeFrequency: "weekly" as const, priority: 0.4 })),
    ...articles.map((a) => ({
      url: absoluteUrl(`/articles/${a.slug}`),
      lastModified: a.modifiedAt,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...journalUrls,
  ];
}
