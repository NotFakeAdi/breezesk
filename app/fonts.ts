import { IBM_Plex_Mono, Newsreader, Schibsted_Grotesk } from "next/font/google";

/**
 * Type system
 *  - Schibsted Grotesk: masthead, navigation, labels and UI. A grotesk drawn
 *    for news publishing — sturdy at 11px, dramatic at 300px. In the "sans"
 *    type style (Settings → Appearance, the default) it also sets headlines,
 *    quotes and article text, so the whole site speaks in one voice.
 *  - Newsreader: headlines and long-form reading in the "serif" type style.
 *    Its optical-size axis keeps one family crisp in body copy and
 *    high-contrast at display sizes. Not preloaded, since the default style
 *    does not use it; the serif style fetches it on first use.
 *  - IBM Plex Mono: dates, figures, tickers and metadata — the "tape".
 * All are self-hosted at build time by next/font (no runtime requests to Google).
 */
export const grotesk = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
  // Italic for emphasis in article text when the grotesk sets the body.
  style: ["normal", "italic"],
  display: "swap",
});

export const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
  preload: false,
});

export const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const fontVariables = `${grotesk.variable} ${newsreader.variable} ${plexMono.variable}`;
