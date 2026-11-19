import { IBM_Plex_Mono, Newsreader, Schibsted_Grotesk } from "next/font/google";

/**
 * Type system
 *  - Schibsted Grotesk: masthead, navigation, labels and UI. A grotesk drawn
 *    for news publishing — sturdy at 11px, dramatic at 300px.
 *  - Newsreader: headlines and long-form reading. Its optical-size axis lets
 *    one family be crisp in body copy and high-contrast at display sizes.
 *  - IBM Plex Mono: dates, figures, tickers and metadata — the "tape".
 * All are self-hosted at build time by next/font (no runtime requests to Google).
 */
export const grotesk = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
  display: "swap",
});

export const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
});

export const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const fontVariables = `${grotesk.variable} ${newsreader.variable} ${plexMono.variable}`;
