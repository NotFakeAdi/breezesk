"use client";

/* eslint-disable @next/next/no-img-element -- Spotify CDN covers are tiny, already sized, and change live */

import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import {
  accessibleLabel,
  albumAlt,
  cardLabel,
  formatTime,
  hasTrack,
  interpolateProgress,
  NOW_PLAYING_ENDPOINT,
  nextFetchDelay,
  pillLine,
  pillVerb,
  POLL_MS,
  MIN_REFETCH_MS,
  progressRatio,
  SPOTIFY_GREEN,
  toNowPlaying,
  trackToShow,
  type NowPlayingTrack,
} from "@/lib/spotify-view";

/* ------------------------------------------------------------------ */
/*  Now-playing store: one poller shared by every widget on the page   */
/*  (hero pill + footer card), paused while the tab is hidden.          */
/* ------------------------------------------------------------------ */

type Snapshot =
  /** First request in flight; `reserve` = the last visit this session had a track, so hold its space. */
  | { phase: "loading"; reserve: boolean }
  /** Not configured, not connected, nothing played, or the first request failed: render nothing. */
  | { phase: "empty" }
  /** `syncedAt` is when `progressMs` was true (receipt time minus the response's CDN age). */
  | { phase: "ready"; track: NowPlayingTrack; syncedAt: number; receivedAt: number };

const SERVER_SNAPSHOT: Snapshot = { phase: "loading", reserve: false };
const EMPTY: Snapshot = { phase: "empty" };
const HINT_KEY = "breezesk:spotify:has-track";
/** Ignore absurd `Age` headers; the endpoint is cached for ~3s. */
const MAX_AGE_MS = 15_000;

let current: Snapshot | null = null;
const listeners = new Set<() => void>();
let stopPolling: (() => void) | null = null;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

function readHint(): boolean {
  try {
    return window.sessionStorage.getItem(HINT_KEY) === "1";
  } catch {
    return false;
  }
}

function writeHint(value: boolean) {
  try {
    window.sessionStorage.setItem(HINT_KEY, value ? "1" : "0");
  } catch {
    // Private mode or storage disabled: the hint is only a nicety.
  }
}

/** Client snapshot. Created lazily so sessionStorage is never touched during SSR. */
function getSnapshot(): Snapshot {
  if (!current) current = { phase: "loading", reserve: readHint() };
  return current;
}

const getServerSnapshot = () => SERVER_SNAPSHOT;

function publish(next: Snapshot) {
  current = next;
  for (const listener of listeners) listener();
}

/** Starts polling; returns its teardown. */
function startPolling(): () => void {
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | null = null;
  let lastRequest = 0;
  // Spotify is not set up on the server: that cannot change without a redeploy, so stop asking.
  let halted = false;

  const hidden = () => document.visibilityState === "hidden";

  function schedule(delay: number) {
    clearTimeout(timer);
    timer = undefined;
    if (disposed || halted || hidden()) return;
    timer = setTimeout(load, delay);
  }

  async function load() {
    clearTimeout(timer);
    timer = undefined;
    if (disposed || controller) return;
    const request = new AbortController();
    controller = request;
    lastRequest = Date.now();
    let failed = false;
    try {
      // no-store: skip the browser's HTTP cache (the CDN's 3s copy still absorbs the load).
      const res = await fetch(NOW_PLAYING_ENDPOINT, {
        signal: request.signal,
        cache: "no-store",
        headers: { accept: "application/json" },
      });
      if (!res.ok) throw new Error(`Now playing: HTTP ${res.status}`);
      const data = toNowPlaying(await res.json());
      if (disposed) return;
      if (!data) throw new Error("Now playing: unexpected response");
      if (!data.configured) halted = true;
      const before = getSnapshot();
      const shown = before.phase === "ready" ? before.track : null;
      const track = trackToShow(shown, data);
      if (!track) {
        publish(EMPTY);
        writeHint(false);
      } else if (hasTrack(data)) {
        const receivedAt = Date.now();
        const age = track.isPlaying ? Math.min(MAX_AGE_MS, (Number(res.headers.get("age")) || 0) * 1000) : 0;
        publish({ phase: "ready", track, syncedAt: receivedAt - Math.max(0, age), receivedAt });
        writeHint(true);
      } else if (before.phase === "ready" && track !== shown) {
        // No track in the answer: keep the one on screen, now as last played.
        publish({ ...before, track });
      }
    } catch {
      if (disposed) return;
      failed = true;
      // Keep the last good track through a blip; with nothing to show, show nothing.
      if (getSnapshot().phase === "loading") publish(EMPTY);
    } finally {
      if (controller === request) controller = null;
      if (!disposed) {
        const snap = getSnapshot();
        schedule(!failed && snap.phase === "ready" ? nextFetchDelay(snap.track, Date.now() - snap.syncedAt) : POLL_MS);
      }
    }
  }

  function onVisibility() {
    if (hidden()) {
      clearTimeout(timer);
      timer = undefined;
      return;
    }
    if (halted || controller || timer !== undefined) return;
    // Back in view: refresh now, unless a request went out moments ago.
    const since = Date.now() - lastRequest;
    if (since >= MIN_REFETCH_MS) void load();
    else schedule(MIN_REFETCH_MS - since);
  }

  document.addEventListener("visibilitychange", onVisibility);
  if (!hidden()) void load();

  return () => {
    disposed = true;
    controller?.abort();
    controller = null;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  clearTimeout(idleTimer);
  idleTimer = undefined;
  if (!stopPolling) stopPolling = startPolling();
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    // Linger briefly so remounts (Strict Mode, client navigations) reuse the poller.
    idleTimer = setTimeout(() => {
      stopPolling?.();
      stopPolling = null;
    }, 2000);
  };
}

function useNowPlaying(): Snapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/* ------------------------------------------------------------------ */
/*  One-second clock for the progress bar (only while something plays) */
/* ------------------------------------------------------------------ */

let clockNow = 0;
let clockTimer: ReturnType<typeof setInterval> | undefined;
const clockListeners = new Set<() => void>();

function subscribeClock(listener: () => void): () => void {
  clockListeners.add(listener);
  if (clockTimer === undefined) {
    clockNow = Date.now();
    clockTimer = setInterval(() => {
      clockNow = Date.now();
      for (const l of clockListeners) l();
    }, 1000);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size) return;
    clearInterval(clockTimer);
    clockTimer = undefined;
  };
}

const noSubscribe = () => () => {};
const getClock = () => clockNow;

function useClock(active: boolean): number {
  return useSyncExternalStore(active ? subscribeClock : noSubscribe, getClock, getClock);
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

type Props = { variant: "pill" | "card"; className?: string };

/**
 * What I'm listening to on Spotify (or last played), from /api/spotify/now-playing.
 * "pill" sits on paper (homepage hero, beside the Discord pill); "card" sits on
 * ink (footer, under the Discord card). Renders nothing unless there is a track.
 */
export function SpotifyNowPlaying({ variant, className = "" }: Props) {
  const snapshot = useNowPlaying();

  if (snapshot.phase === "loading") {
    if (!snapshot.reserve) return null;
    return variant === "pill" ? <PillSkeleton className={className} /> : <CardSkeleton className={className} />;
  }
  if (snapshot.phase === "empty") return null;

  return variant === "pill" ? (
    <NowPlayingPill track={snapshot.track} receivedAt={snapshot.receivedAt} className={className} />
  ) : (
    <NowPlayingCard track={snapshot.track} syncedAt={snapshot.syncedAt} receivedAt={snapshot.receivedAt} className={className} />
  );
}

/** A link to the track when the API gave a safe one; otherwise a labelled group. */
function Frame({
  href,
  label,
  title,
  className,
  children,
}: {
  href: string | null;
  label: string;
  title?: string;
  className: string;
  children: ReactNode;
}) {
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} (opens in a new tab)`} title={title} className={className}>
      {children}
    </a>
  ) : (
    <div role="group" aria-label={label} title={title} className={className}>
      {children}
    </div>
  );
}

/* ------------------------------- Pill ------------------------------- */

// Same shape as the Discord pill (components/site/DiscordPresence.tsx).
const pillBase =
  "inline-flex h-11 max-w-full items-center gap-2.5 rounded-full border border-ink/15 bg-paper/85 py-1.5 pl-1.5 pr-4.5 text-[0.9375rem] leading-tight shadow-[0_10px_30px_-18px_rgb(17_17_16/0.35)] backdrop-blur-sm transition-colors hover:border-ink/40";

function PillSkeleton({ className }: { className: string }) {
  return (
    <span aria-hidden className={`${pillBase} w-56 ${className}`}>
      <span className="size-8 shrink-0 rounded-full bg-paper-2 motion-safe:animate-pulse" />
      <span className="h-2.5 flex-1 rounded-full bg-paper-2 motion-safe:animate-pulse" />
    </span>
  );
}

function NowPlayingPill({ track, receivedAt, className }: { track: NowPlayingTrack; receivedAt: number; className: string }) {
  const link = track.url ? "hover:border-ink/35 hover:bg-paper focus-visible:border-ink/35" : "";
  return (
    <Frame
      href={track.url}
      label={accessibleLabel(track, receivedAt)}
      title={pillLine(track)}
      className={`${pillBase} ${link} text-ink-2 ${className}`}
    >
      <span className="relative size-8 shrink-0">
        <Cover track={track} size={32} className="rounded-full bg-paper-2" iconClassName="bg-paper-2 text-muted" />
        <span
          aria-hidden
          className="absolute -bottom-0.5 -right-0.5 grid size-[15px] place-items-center rounded-full bg-paper ring-2 ring-paper"
        >
          {track.isPlaying ? (
            <Equalizer className="h-[9px]" />
          ) : (
            <SpotifyGlyph className="size-[13px]" style={{ color: SPOTIFY_GREEN }} />
          )}
        </span>
      </span>
      <span className="min-w-0 max-w-[22rem] truncate">
        {pillVerb(track)} <span className="font-medium text-ink">{track.title}</span>
        {track.artist ? <span className="text-muted"> — {track.artist}</span> : null}
      </span>
    </Frame>
  );
}

/* ------------------------------- Card ------------------------------- */

const cardBase = "block rounded-xl border border-paper/15 p-4";

function CardSkeleton({ className }: { className: string }) {
  return (
    <div aria-hidden className={`${cardBase} ${className}`}>
      <div className="flex items-center gap-3">
        <span className="size-14 shrink-0 rounded-md bg-paper/10 motion-safe:animate-pulse" />
        <span className="flex-1 space-y-2">
          <span className="block h-2.5 w-1/3 rounded-full bg-paper/10 motion-safe:animate-pulse" />
          <span className="block h-3 w-2/3 rounded-full bg-paper/10 motion-safe:animate-pulse" />
          <span className="block h-2.5 w-1/2 rounded-full bg-paper/10 motion-safe:animate-pulse" />
        </span>
      </div>
    </div>
  );
}

function NowPlayingCard({
  track,
  syncedAt,
  receivedAt,
  className,
}: {
  track: NowPlayingTrack;
  syncedAt: number;
  receivedAt: number;
  className: string;
}) {
  const showProgress = track.isPlaying && track.durationMs > 0;
  const now = useClock(showProgress);
  const progress = interpolateProgress(track, Math.max(0, now - syncedAt));
  const link = track.url ? "group transition-colors hover:border-paper/35 hover:bg-paper/[0.04] focus-visible:border-paper/35" : "";

  return (
    <Frame href={track.url} label={accessibleLabel(track, receivedAt)} className={`${cardBase} ${link} ${className}`}>
      <span className="flex items-center gap-3">
        <Cover track={track} size={56} className="rounded-md bg-paper/10" iconClassName="bg-paper/[0.07] text-paper/50" />
        <span className="min-w-0 flex-1">
          <span className="meta flex items-center gap-2 text-paper/55">
            {track.isPlaying ? <Equalizer className="h-2.5" /> : null}
            <span className="truncate">{cardLabel(track, receivedAt)}</span>
          </span>
          <span className="mt-1.5 block truncate text-[0.9375rem] font-medium leading-snug text-paper">{track.title}</span>
          {track.artist ? <span className="block truncate text-[0.8125rem] leading-snug text-paper/70">{track.artist}</span> : null}
        </span>
        <SpotifyGlyph className="size-4 shrink-0 self-start text-paper/35 transition-colors group-hover:text-[#1DB954]" />
      </span>
      {showProgress ? (
        <span aria-hidden className="mt-3.5 block">
          <span className="relative block h-1 overflow-hidden rounded-full bg-paper/15">
            <span
              // Remount per track so the bar never sweeps backwards when the song changes.
              key={`${track.url ?? ""}|${track.title}`}
              className="absolute inset-y-0 left-0 rounded-full bg-accent motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-linear"
              style={{ width: `${progressRatio(progress, track.durationMs) * 100}%` }}
            />
          </span>
          <span className="mt-1.5 flex justify-between font-mono text-[0.6875rem] tabular text-paper/55">
            <span>{formatTime(progress)}</span>
            <span>{formatTime(track.durationMs)}</span>
          </span>
        </span>
      ) : null}
    </Frame>
  );
}

/* ------------------------------ Pieces ------------------------------ */

function Cover({
  track,
  size,
  className,
  iconClassName,
}: {
  track: NowPlayingTrack;
  size: number;
  className: string;
  iconClassName: string;
}) {
  if (!track.albumArt) {
    return (
      <span aria-hidden className={`grid shrink-0 place-items-center ${className} ${iconClassName}`} style={{ width: size, height: size }}>
        <NoteIcon />
      </span>
    );
  }
  return (
    <img
      src={track.albumArt}
      width={size}
      height={size}
      alt={albumAlt(track)}
      decoding="async"
      referrerPolicy="no-referrer"
      className={`shrink-0 object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

const EQ_KEYFRAMES = "@keyframes spotify-eq{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}";
const EQ_BARS = [
  { rest: 0.55, duration: "0.9s", delay: "-0.2s" },
  { rest: 1, duration: "1.1s", delay: "-0.6s" },
  { rest: 0.4, duration: "0.8s", delay: "-0.4s" },
] as const;

/** Three accent bars that bounce while a track plays; still (at rest heights) under reduced motion. */
function Equalizer({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-end gap-[2px] ${className}`}>
      <style href="breezesk-spotify-eq" precedence="default">
        {EQ_KEYFRAMES}
      </style>
      {EQ_BARS.map((bar, i) => (
        <span
          key={i}
          className="block h-full w-[2px] origin-bottom rounded-full bg-accent motion-safe:animate-[spotify-eq_1s_ease-in-out_infinite]"
          style={{ transform: `scaleY(${bar.rest})`, animationDuration: bar.duration, animationDelay: bar.delay }}
        />
      ))}
    </span>
  );
}

/** Spotify mark (Simple Icons, CC0). */
function SpotifyGlyph({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className} style={style}>
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0Zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02Zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2Zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3Z" />
    </svg>
  );
}

function NoteIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden>
      <path d="M9 17.5a3 3 0 1 1-2-2.83V5.2l12-2.2v12.5a3 3 0 1 1-2-2.83V7.4l-8 1.47v8.63Z" />
    </svg>
  );
}
