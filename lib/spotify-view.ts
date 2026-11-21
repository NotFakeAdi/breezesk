/**
 * Spotify "now playing" helpers for the public widget
 * (components/site/SpotifyNowPlaying.tsx) and the Settings → Social panel.
 * Pure and client-safe: no fetching, no tokens, no "server-only".
 */

/** Same-origin, CDN-cached (~3s) endpoint served by app/api/spotify/now-playing. */
export const NOW_PLAYING_ENDPOINT = "/api/spotify/now-playing";
/** Starts the owner-only OAuth flow (a full navigation, never a fetch). */
export const SPOTIFY_CONNECT_PATH = "/api/spotify/connect";
export const SPOTIFY_DASHBOARD_URL = "https://developer.spotify.com/dashboard";
export const SPOTIFY_GREEN = "#1DB954";

/** Regular refresh while the tab is visible (the CDN copy is at most ~3s old). */
export const POLL_MS = 5_000;
/** Shortest gap between requests, e.g. when a track is about to end or the tab comes back into view. */
export const MIN_REFETCH_MS = 2_000;
/** How long after a track's local end the next request goes out. */
export const END_GRACE_MS = 1_000;

export type NowPlayingTrack = {
  isPlaying: boolean;
  title: string;
  artist: string;
  album: string;
  albumArt: string | null;
  /** The track on open.spotify.com; null when the API sent anything but an https link. */
  url: string | null;
  progressMs: number;
  durationMs: number;
  playedAt: string | null;
};

export type NowPlaying = { configured: boolean; connected: boolean; track: NowPlayingTrack | null };

/** What `getSpotifyStatus()` (lib/spotify.ts, server-only) returns; mirrored here for client components. */
export type SpotifyStatus = {
  configured: boolean;
  connected: boolean;
  account: { displayName: string; url: string } | null;
  redirectUri: string;
};

/* ------------------------------------------------------------------ */
/*  Parsing                                                            */
/* ------------------------------------------------------------------ */

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const nonNegative = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

/** Returns the URL only if it is a well-formed https:// link (never javascript:, data: …). */
export function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function toTrack(value: unknown): NowPlayingTrack | null {
  if (!value || typeof value !== "object") return null;
  const t = value as Record<string, unknown>;
  const title = text(t.title);
  if (!title) return null;
  const durationMs = nonNegative(t.durationMs);
  const progressMs = nonNegative(t.progressMs);
  const playedAt = typeof t.playedAt === "string" && !Number.isNaN(Date.parse(t.playedAt)) ? t.playedAt : null;
  return {
    isPlaying: t.isPlaying === true,
    title,
    artist: text(t.artist),
    album: text(t.album),
    albumArt: httpsUrl(t.albumArt),
    url: httpsUrl(t.url),
    progressMs: durationMs ? Math.min(progressMs, durationMs) : progressMs,
    durationMs,
    playedAt,
  };
}

/** Narrows a `/api/spotify/now-playing` body to a usable shape, or null if it is not one. */
export function toNowPlaying(value: unknown): NowPlaying | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const configured = v.configured === true;
  const connected = configured && v.connected === true;
  return { configured, connected, track: connected ? toTrack(v.track) : null };
}

/** True when there is something worth showing on the public site. */
export function hasTrack(data: NowPlaying | null | undefined): data is NowPlaying & { track: NowPlayingTrack } {
  return !!(data && data.configured && data.connected && data.track);
}

/**
 * The track to show after a response. When Spotify is still connected but the
 * answer has no track (the server could not reach Spotify and had nothing
 * saved), the track already on screen stays, as last played. Not configured
 * or disconnected clears it.
 */
export function trackToShow(previous: NowPlayingTrack | null, data: NowPlaying): NowPlayingTrack | null {
  if (hasTrack(data)) return data.track;
  if (previous && data.configured && data.connected) return previous.isPlaying ? { ...previous, isPlaying: false } : previous;
  return null;
}

/* ------------------------------------------------------------------ */
/*  Time and progress                                                  */
/* ------------------------------------------------------------------ */

/** "3:05", or "1:02:03" past an hour. Negative or invalid input reads "0:00". */
export function formatTime(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/**
 * Progress `elapsedMs` after the API reported it: it advances only while the
 * track is playing and never runs past the track's length.
 */
export function interpolateProgress(
  track: Pick<NowPlayingTrack, "isPlaying" | "progressMs" | "durationMs">,
  elapsedMs: number,
): number {
  const base = Math.max(0, Number.isFinite(track.progressMs) ? track.progressMs : 0);
  const value = track.isPlaying ? base + Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0) : base;
  return track.durationMs > 0 ? Math.min(value, track.durationMs) : value;
}

/** 0–1 share of the track that has played. */
export function progressRatio(progressMs: number, durationMs: number): number {
  if (!(durationMs > 0) || !Number.isFinite(progressMs)) return 0;
  return Math.min(1, Math.max(0, progressMs / durationMs));
}

/**
 * When to ask again: every 5s, or just after the playing track ends if that
 * comes sooner (never sooner than 2s apart, so a stale cached response cannot cause a burst).
 */
export function nextFetchDelay(track: NowPlayingTrack | null | undefined, elapsedMs = 0): number {
  if (!track?.isPlaying || !(track.durationMs > 0)) return POLL_MS;
  const remaining = track.durationMs - interpolateProgress(track, elapsedMs);
  return Math.min(POLL_MS, Math.max(MIN_REFETCH_MS, remaining + END_GRACE_MS));
}

const UNITS = [
  { limit: 60, size: 1, short: "m", long: "minute" },
  { limit: 24, size: 60, short: "h", long: "hour" },
  { limit: 7, size: 60 * 24, short: "d", long: "day" },
  { limit: 5, size: 60 * 24 * 7, short: "w", long: "week" },
  { limit: 12, size: 60 * 24 * 30, short: "mo", long: "month" },
  { limit: Infinity, size: 60 * 24 * 365, short: "y", long: "year" },
] as const;

/**
 * "just now", "5m ago", "2h ago", "3d ago" … ("2 hours ago" with `long`).
 * Null for a missing or unreadable date.
 */
export function timeAgo(from: string | number | Date | null | undefined, now: number, style: "short" | "long" = "short"): string | null {
  if (from === null || from === undefined || from === "") return null;
  const then = from instanceof Date ? from.getTime() : typeof from === "number" ? from : Date.parse(from);
  if (!Number.isFinite(then) || !Number.isFinite(now)) return null;
  const minutes = Math.floor(Math.max(0, now - then) / 60_000);
  if (minutes < 1) return "just now";
  const unit = UNITS.find((u) => Math.floor(minutes / u.size) < u.limit) ?? UNITS[UNITS.length - 1];
  // 360–364 days is past 11 months but short of a year: call it a year.
  const n = Math.max(1, Math.floor(minutes / unit.size));
  return style === "long" ? `${n} ${unit.long}${n === 1 ? "" : "s"} ago` : `${n}${unit.short} ago`;
}

/* ------------------------------------------------------------------ */
/*  Labels                                                             */
/* ------------------------------------------------------------------ */

type LabelTrack = Pick<NowPlayingTrack, "isPlaying" | "title" | "artist" | "playedAt">;

/** "Song — Artist", or just the song when the artist is unknown. */
export function trackLine(track: Pick<NowPlayingTrack, "title" | "artist">): string {
  return track.artist ? `${track.title} — ${track.artist}` : track.title;
}

/** Lead-in for the hero pill. */
export function pillVerb(track: Pick<NowPlayingTrack, "isPlaying">): string {
  return track.isPlaying ? "Listening to" : "Last played";
}

/** "Listening to Song — Artist" / "Last played Song — Artist". */
export function pillLine(track: Pick<NowPlayingTrack, "isPlaying" | "title" | "artist">): string {
  return `${pillVerb(track)} ${trackLine(track)}`;
}

/** Eyebrow for the footer card: "Now playing" or "Last played · 2h ago". */
export function cardLabel(track: LabelTrack, now: number): string {
  if (track.isPlaying) return "Now playing";
  const ago = timeAgo(track.playedAt, now);
  return ago ? `Last played · ${ago}` : "Last played";
}

/** Full sentence for screen readers (the link's accessible name, minus "opens in a new tab"). */
export function accessibleLabel(track: LabelTrack, now: number): string {
  const song = track.artist ? `${track.title} by ${track.artist}` : track.title;
  if (track.isPlaying) return `Listening to ${song} on Spotify`;
  const ago = timeAgo(track.playedAt, now, "long");
  return `Last played on Spotify${ago ? `, ${ago}` : ""}: ${song}`;
}

/** Alt text for the cover image. */
export function albumAlt(track: Pick<NowPlayingTrack, "album" | "title">): string {
  return `Album art for ${track.album || track.title}`;
}

/* ------------------------------------------------------------------ */
/*  Settings → Social                                                  */
/* ------------------------------------------------------------------ */

export const SPOTIFY_NOTICE_KEYS = ["connected", "cancelled", "error", "not-configured"] as const;
export type SpotifyNoticeKey = (typeof SPOTIFY_NOTICE_KEYS)[number];
export type SpotifyNotice = { key: SpotifyNoticeKey; tone: "success" | "info" | "error" | "warning"; message: string };

const NOTICES: Record<SpotifyNoticeKey, Omit<SpotifyNotice, "key">> = {
  connected: { tone: "success", message: "Spotify is connected. The site starts showing what you play within a few seconds." },
  cancelled: { tone: "info", message: "You cancelled the Spotify connection. Nothing was changed." },
  error: {
    tone: "error",
    message:
      "Spotify could not be connected. Try again; if it keeps failing, check that the Redirect URI in your Spotify app matches the one under Setup exactly.",
  },
  "not-configured": {
    tone: "warning",
    message: "Spotify is not set up on the server yet. Follow the steps below, then connect.",
  },
};

/** The one-time notice for `?spotify=…` after the OAuth callback, or null. */
export function spotifyNotice(param: string | string[] | undefined | null): SpotifyNotice | null {
  const value = Array.isArray(param) ? param[0] : param;
  if (!value || !(SPOTIFY_NOTICE_KEYS as readonly string[]).includes(value)) return null;
  const key = value as SpotifyNoticeKey;
  return { key, ...NOTICES[key] };
}
