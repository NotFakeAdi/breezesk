import type { EmbedProvider } from "./types";

/** Validation and URL parsing for the small allow-list of embeddable providers. Client-safe. */

export const TRADINGVIEW_INTERVALS = ["1", "5", "15", "30", "60", "240", "D", "W", "M"] as const;

const ID_PATTERNS: Record<EmbedProvider, RegExp> = {
  youtube: /^[A-Za-z0-9_-]{11}$/,
  vimeo: /^\d{1,12}$/,
  tradingview: /^(?:[A-Z0-9_]{1,24}:)?[A-Z0-9_.!-]{1,40}$/i,
};

export function isValidEmbedId(provider: EmbedProvider, id: string): boolean {
  return ID_PATTERNS[provider]?.test(id) ?? false;
}

export function isEmbedProvider(value: unknown): value is EmbedProvider {
  return value === "youtube" || value === "vimeo" || value === "tradingview";
}

/** Turns a pasted URL (or a bare TradingView symbol) into a provider + id, or null. */
export function parseEmbedInput(input: string): { provider: EmbedProvider; embedId: string } | null {
  const raw = input.trim();
  if (!raw) return null;

  let url: URL | null = null;
  try {
    url = new URL(raw);
  } catch {
    url = null;
  }

  if (url && /^https?:$/.test(url.protocol)) {
    const host = url.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtu.be") {
      const id = url.pathname.slice(1).split("/")[0];
      if (isValidEmbedId("youtube", id)) return { provider: "youtube", embedId: id };
    }
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const v = url.searchParams.get("v");
      if (v && isValidEmbedId("youtube", v)) return { provider: "youtube", embedId: v };
      const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
      if (m) return { provider: "youtube", embedId: m[1] };
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const m = url.pathname.match(/\/(?:video\/)?(\d{1,12})(?:\/|$)/);
      if (m) return { provider: "vimeo", embedId: m[1] };
    }
    if (host === "tradingview.com") {
      const symbol =
        url.searchParams.get("symbol") ?? url.pathname.match(/^\/(?:symbols|chart)\/([^/]+)/)?.[1]?.replace("-", ":");
      if (symbol && isValidEmbedId("tradingview", symbol.toUpperCase()))
        return { provider: "tradingview", embedId: symbol.toUpperCase() };
    }
    return null;
  }

  // Bare TradingView symbol such as BINANCE:BTCUSDT or NASDAQ:AAPL
  if (/^[A-Z0-9_]{1,24}:[A-Z0-9_.!-]{1,40}$/i.test(raw)) {
    return { provider: "tradingview", embedId: raw.toUpperCase() };
  }
  return null;
}

export function embedFrameSrc(provider: EmbedProvider, id: string, interval = "D"): string | null {
  if (!isValidEmbedId(provider, id)) return null;
  switch (provider) {
    case "youtube":
      return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
    case "vimeo":
      return `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1`;
    case "tradingview": {
      const iv = (TRADINGVIEW_INTERVALS as readonly string[]).includes(interval) ? interval : "D";
      const params = new URLSearchParams({
        symbol: id,
        interval: iv,
        theme: "light",
        style: "1",
        locale: "en",
        hide_side_toolbar: "1",
        allow_symbol_change: "0",
        saveimage: "0",
        withdateranges: "1",
      });
      return `https://s.tradingview.com/widgetembed/?${params.toString()}`;
    }
  }
}

export function embedThumbnail(provider: EmbedProvider, id: string): string | null {
  if (provider === "youtube" && isValidEmbedId("youtube", id)) return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  return null;
}

export const PROVIDER_LABEL: Record<EmbedProvider, string> = {
  youtube: "YouTube",
  vimeo: "Vimeo",
  tradingview: "TradingView",
};
