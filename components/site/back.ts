/**
 * Where the site's Back button should take a reader, worked out from the
 * tab's history. Kept free of React so it can be tested on its own.
 */

/**
 * How many steps back the previous page on this site is, or null when there
 * isn't one (the reader arrived from a search engine, a link elsewhere, or
 * opened this page in a new tab).
 *
 * `urls` is the tab's same-site history, oldest first (what the Navigation
 * API's `entries()` returns), and `currentIndex` is where the reader is in it.
 * Entries for the same page (in-page jumps such as a table-of-contents link,
 * which only change the #hash) are skipped, so Back always leaves the page.
 */
export function stepsToPreviousPage(urls: (string | null)[], currentIndex: number, currentUrl: string): number | null {
  let here: URL;
  try {
    here = new URL(currentUrl);
  } catch {
    return null;
  }
  for (let i = Math.min(currentIndex, urls.length) - 1; i >= 0; i--) {
    const raw = urls[i];
    if (!raw) continue;
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      continue;
    }
    if (url.origin !== here.origin) return null;
    if (url.pathname !== here.pathname || url.search !== here.search) return currentIndex - i;
  }
  return null;
}

/**
 * The same answer for browsers without the Navigation API: one step back when
 * the page was opened from another page on this site in the same tab.
 */
export function stepsFromReferrer(referrer: string, currentUrl: string, historyLength: number): number | null {
  if (!referrer || historyLength < 2) return null;
  try {
    const from = new URL(referrer);
    const here = new URL(currentUrl);
    if (from.origin !== here.origin) return null;
    return from.pathname !== here.pathname || from.search !== here.search ? 1 : null;
  } catch {
    return null;
  }
}
