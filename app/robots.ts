import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/public/site";
import { getSiteSettings } from "@/lib/settings";

/**
 * Crawling stays allowed even before launch: a crawler has to fetch a page to
 * see its noindex tag, and blocking it here would let bare URLs get indexed
 * from links elsewhere. The sitemap is only advertised once the site is open.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { general } = await getSiteSettings();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/preview", "/api/"] }],
    sitemap: general.search.indexable ? absoluteUrl("/sitemap.xml") : undefined,
    host: absoluteUrl("/"),
  };
}
