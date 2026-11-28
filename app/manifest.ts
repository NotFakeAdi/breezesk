import type { MetadataRoute } from "next";
import { getSiteSettings } from "@/lib/settings";

/** Lets phones save the site to the home screen with its name and icon. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { general, appearance } = await getSiteSettings();
  const paper = appearance.paper === "white" ? "#ffffff" : "#f6f5f0";
  return {
    name: general.siteName,
    short_name: general.siteName,
    description: general.description,
    start_url: "/",
    display: "browser",
    background_color: paper,
    theme_color: paper,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
