import type { MetadataRoute } from "next";
import { getAllPublicArticles, getCategories, getPopularTags } from "@/lib/public/queries";
import { absoluteUrl } from "@/lib/public/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, categories, tags] = await Promise.all([getAllPublicArticles(), getCategories(), getPopularTags(500)]);
  const latest = articles[0]?.modifiedAt;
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
  ];
}
