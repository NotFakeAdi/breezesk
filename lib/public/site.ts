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
