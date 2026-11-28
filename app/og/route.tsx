import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { cardResponse, renderCard } from "@/lib/public/og";
import { getSiteSettings } from "@/lib/settings";

/** The site-wide share card (used when no default sharing image is chosen). */
async function siteCard() {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.settings);
  const { general, appearance } = await getSiteSettings();
  return renderCard({
    variant: "site",
    kicker: "My working notebook",
    title: general.siteName,
    footer: general.tagline,
    siteName: general.siteName,
    accent: appearance.accent,
    paper: appearance.paper,
  });
}

export async function GET() {
  return cardResponse(await siteCard());
}
