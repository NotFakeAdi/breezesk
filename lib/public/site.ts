import "server-only";
import { getSiteSettings } from "../settings";
import { getCategories, getMedia, SAMPLE_TAG_SLUG } from "./queries";

export type NavLink = { label: string; href: string };

export { SAMPLE_TAG_SLUG };

/** Primary navigation: the configured menu, or every category when none is configured. */
export async function getPrimaryNav(): Promise<NavLink[]> {
  const [{ navigation }, categories] = await Promise.all([getSiteSettings(), getCategories()]);
  if (navigation.items.length) return navigation.items;
  return categories.map((c) => ({ label: c.name, href: `/category/${c.slug}` }));
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

export function absoluteUrl(path: string) {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export type ShareImage = { url: string; width: number; height: number; alt: string };

/**
 * The image a shared link shows when the page has none of its own: the one
 * chosen under Settings → General & SEO, or the generated typographic card.
 */
export async function getShareImage(): Promise<ShareImage> {
  const { general } = await getSiteSettings();
  const alt = `${general.siteName} — ${general.tagline}`;
  const chosen = await getMedia(general.defaultOgImageId);
  if (chosen) return { url: chosen.url, width: chosen.width ?? 1200, height: chosen.height ?? 630, alt: chosen.alt || alt };
  return { url: "/og", width: 1200, height: 630, alt };
}

/**
 * Open Graph tags for a page with its own address (sections, tags, the
 * archive…), so a shared link previews as that page rather than the front
 * page. Setting `openGraph` on a page replaces the site-wide block, including
 * its share image, so the default image is added back.
 */
export async function pageOpenGraph({ title, description, path }: { title: string; description?: string; path: string }) {
  const [{ general }, image] = await Promise.all([getSiteSettings(), getShareImage()]);
  return {
    type: "website" as const,
    siteName: general.siteName,
    locale: "en_GB",
    title,
    description,
    url: path,
    images: [image],
  };
}

/** schema.org BreadcrumbList from (name, path) pairs, Home first. */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** Serialises JSON-LD for a <script> tag without letting "</script>" break out. */
export function jsonLdString(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\u003c");
}
