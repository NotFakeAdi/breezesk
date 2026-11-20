import type { Metadata, Viewport } from "next";
import { getSiteSettings } from "@/lib/settings";
import { fontVariables } from "./fonts";
import "./globals.css";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

export async function generateMetadata(): Promise<Metadata> {
  "use cache";
  const { general } = await getSiteSettings();
  return {
    metadataBase: SITE_URL,
    title: { default: `${general.siteName} — ${general.tagline}`, template: `%s — ${general.siteName}` },
    description: general.description,
    applicationName: general.siteName,
    authors: [{ name: general.authorName }],
    // No site-wide canonical: pages that don't set their own (404s) would otherwise all claim to be the front page.
    alternates: {
      types: { "application/rss+xml": [{ url: "/feed.xml", title: general.siteName }] },
    },
    openGraph: {
      type: "website",
      siteName: general.siteName,
      title: general.siteName,
      description: general.description,
      url: "/",
      locale: "en_GB",
    },
    twitter: {
      card: "summary_large_image",
      site: general.twitterHandle ? `@${general.twitterHandle.replace(/^@/, "")}` : undefined,
    },
    formatDetection: { telephone: false },
  } as Metadata;
}

export const viewport: Viewport = {
  themeColor: "#f6f5f0",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { appearance } = await getSiteSettings();
  return (
    <html
      lang="en"
      className={fontVariables}
      data-paper={appearance.paper}
      data-type={appearance.typeface}
      style={{ ["--accent" as string]: appearance.accent }}
    >
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
