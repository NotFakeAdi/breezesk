import "server-only";
import { getSiteSettings } from "../settings";
import { getCategories } from "./queries";

export type NavLink = { label: string; href: string };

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

/**
 * Open Graph tags for a page with its own address (sections, tags, the
 * archive…), so a shared link previews as that page rather than the front
 * page. Setting `openGraph` on a page replaces the site-wide block, including
 * the default share card from app/opengraph-image.tsx, so it's added back.
 */
export async function pageOpenGraph({ title, description, path }: { title: string; description?: string; path: string }) {
  const { general } = await getSiteSettings();
  return {
    type: "website" as const,
    siteName: general.siteName,
    locale: "en_GB",
    title,
    description,
    url: path,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${general.siteName} — my working notebook` }],
  };
}
