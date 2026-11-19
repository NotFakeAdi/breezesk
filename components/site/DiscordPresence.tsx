"use client";

/* eslint-disable @next/next/no-img-element -- Discord/Spotify CDN images are tiny, already sized, and change live */

import { useCallback, useSyncExternalStore } from "react";
import {
  activeDevice,
  activityLine,
  backoffDelay,
  discordAvatarUrl,
  discordProfileUrl,
  displayName,
  isDiscordId,
  LANYARD_REST,
  LANYARD_SOCKET,
  statusColor,
  statusLabel,
  summarizeActivity,
  toPresence,
  type ActivitySummary,
  type DiscordStatus,
  type LanyardPresence,
} from "@/lib/discord";
import { SocialIcon } from "./SocialIcon";

/* ------------------------------------------------------------------ */
/*  Live presence store: one REST fetch + one socket per user ID,      */
/*  shared by every widget on the page (hero pill + footer card).      */
/* ------------------------------------------------------------------ */

type Snapshot = { phase: "loading" } | { phase: "ready"; presence: LanyardPresence } | { phase: "unavailable" };

const LOADING: Snapshot = { phase: "loading" };
const UNAVAILABLE: Snapshot = { phase: "unavailable" };

type Channel = {
  snapshot: Snapshot;
  listeners: Set<() => void>;
  stop: (() => void) | null;
  idleTimer: ReturnType<typeof setTimeout> | undefined;
};

const channels = new Map<string, Channel>();

function channelFor(userId: string): Channel {
  let channel = channels.get(userId);
  if (!channel) {
    channel = { snapshot: LOADING, listeners: new Set(), stop: null, idleTimer: undefined };
    channels.set(userId, channel);
  }
  return channel;
}

function publish(channel: Channel, snapshot: Snapshot) {
  channel.snapshot = snapshot;
  for (const listener of channel.listeners) listener();
}

/** Opens the REST + WebSocket connection; returns its teardown. */
function connect(userId: string, channel: Channel): () => void {
  let disposed = false;
  let socket: WebSocket | null = null;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let attempts = 0;
  const abort = new AbortController();

  const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

  function open() {
    if (disposed || socket) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(LANYARD_SOCKET);
    } catch {
      return scheduleReconnect();
    }
    socket = ws;
    ws.onmessage = (event) => {
      let message: { op?: number; t?: string; d?: unknown };
      try {
        message = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (message.op === 1) {
        const interval = Number((message.d as { heartbeat_interval?: number } | undefined)?.heartbeat_interval) || 30_000;
        ws.send(JSON.stringify({ op: 2, d: { subscribe_to_id: userId } }));
        clearInterval(heartbeat);
        heartbeat = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ op: 3 }));
        }, interval);
      } else if (message.op === 0 && (message.t === "INIT_STATE" || message.t === "PRESENCE_UPDATE")) {
        const presence = toPresence(message.d);
        if (presence) {
          attempts = 0;
          publish(channel, { phase: "ready", presence });
        }
      }
    };
    ws.onclose = () => {
      clearInterval(heartbeat);
      if (socket === ws) socket = null;
      scheduleReconnect();
    };
  }

  function scheduleReconnect() {
    if (disposed || retry !== undefined) return;
    // While the tab is hidden, wait for it to come back (see onVisibility).
    if (hidden()) return;
    retry = setTimeout(() => {
      retry = undefined;
      open();
    }, backoffDelay(attempts++));
  }

  function onVisibility() {
    if (!hidden() && !socket && retry === undefined) {
      attempts = 0;
      open();
    }
  }

  document.addEventListener("visibilitychange", onVisibility);

  fetch(`${LANYARD_REST}/${userId}`, { signal: abort.signal, cache: "no-store" })
    .then((res) => res.json() as Promise<{ success?: boolean; data?: unknown; error?: { code?: string } }>)
    .then((body) => {
      if (disposed) return;
      const presence = body.success ? toPresence(body.data) : null;
      if (presence) {
        publish(channel, { phase: "ready", presence });
        open();
      } else {
        // Not monitored (the account has not joined discord.gg/lanyard) or unknown: link out, no live status.
        publish(channel, UNAVAILABLE);
      }
    })
    .catch(() => {
      if (disposed) return;
      // Network or CORS trouble: show the plain link, but let the socket try to fill it in.
      if (channel.snapshot.phase === "loading") publish(channel, UNAVAILABLE);
      open();
    });

  return () => {
    disposed = true;
    abort.abort();
    clearInterval(heartbeat);
    clearTimeout(retry);
    document.removeEventListener("visibilitychange", onVisibility);
    if (socket) {
      socket.onclose = null;
      socket.onmessage = null;
      socket.close();
      socket = null;
    }
  };
}

function subscribe(userId: string, listener: () => void): () => void {
  const channel = channelFor(userId);
  channel.listeners.add(listener);
  clearTimeout(channel.idleTimer);
  channel.idleTimer = undefined;
  if (!channel.stop) channel.stop = connect(userId, channel);
  return () => {
    channel.listeners.delete(listener);
    if (channel.listeners.size) return;
    // Linger briefly so remounts (Strict Mode, client navigations) reuse the socket.
    channel.idleTimer = setTimeout(() => {
      channel.stop?.();
      channel.stop = null;
    }, 2000);
  };
}

const serverSnapshot = () => LOADING;

function usePresence(userId: string): Snapshot {
  const valid = isDiscordId(userId);
  const sub = useCallback((listener: () => void) => (valid ? subscribe(userId, listener) : () => {}), [userId, valid]);
  const get = useCallback(() => (valid ? channelFor(userId).snapshot : UNAVAILABLE), [userId, valid]);
  return useSyncExternalStore(sub, get, serverSnapshot);
}

/* ------------------------------------------------------------------ */
/*  Pieces                                                             */
/* ------------------------------------------------------------------ */

function StatusDot({ status, size, ringClassName }: { status: DiscordStatus; size: number; ringClassName: string }) {
  return (
    <span
      className={`absolute -bottom-px -right-px grid place-items-center rounded-full ring-2 ${ringClassName}`}
      style={{ width: size, height: size }}
    >
      {status === "online" ? (
        <span
          aria-hidden
          className="absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping"
          style={{ background: statusColor(status), animationDuration: "2.4s" }}
        />
      ) : null}
      <span aria-hidden className="relative size-full rounded-full" style={{ background: statusColor(status) }} />
      <span className="sr-only">{statusLabel(status)}</span>
    </span>
  );
}

function Avatar({
  presence,
  size,
  dotSize,
  ringClassName,
  placeholderClassName,
}: {
  presence: LanyardPresence;
  size: number;
  dotSize: number;
  ringClassName: string;
  placeholderClassName: string;
}) {
  const user = presence.discord_user;
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <img
        src={discordAvatarUrl(user, 128)}
        width={size}
        height={size}
        alt={`${displayName(user)} on Discord`}
        decoding="async"
        referrerPolicy="no-referrer"
        className={`size-full rounded-full object-cover ${placeholderClassName}`}
      />
      <StatusDot status={presence.discord_status} size={dotSize} ringClassName={ringClassName} />
    </span>
  );
}

function accessibleSummary(presence: LanyardPresence, activity: ActivitySummary | null) {
  const line = activityLine(activity);
  return `${displayName(presence.discord_user)} on Discord: ${statusLabel(presence.discord_status)}${line ? `. ${line}` : ""} (opens in a new tab)`;
}

type Props = { userId: string; variant: "pill" | "card"; className?: string };

/**
 * Live Discord status via Lanyard (https://github.com/Phineas/lanyard).
 * "pill" sits on paper (homepage hero); "card" sits on ink (footer).
 * If the account is not monitored by Lanyard it degrades to a plain profile link.
 */
export function DiscordPresence({ userId, variant, className = "" }: Props) {
  const id = userId.trim();
  const snapshot = usePresence(id);
  if (!isDiscordId(id)) return null;
  return variant === "pill" ? (
    <PresencePill userId={id} snapshot={snapshot} className={className} />
  ) : (
    <PresenceCard userId={id} snapshot={snapshot} className={className} />
  );
}

/* ------------------------------- Pill ------------------------------- */

const pillBase =
  "inline-flex h-11 max-w-full items-center gap-2.5 rounded-full border border-ink/15 bg-paper/85 py-1.5 pl-1.5 pr-4.5 text-[0.9375rem] leading-tight shadow-[0_10px_30px_-18px_rgb(17_17_16/0.35)] backdrop-blur-sm transition-colors hover:border-ink/40";

function PresencePill({ userId, snapshot, className }: { userId: string; snapshot: Snapshot; className: string }) {
  if (snapshot.phase === "loading") {
    return (
      <span aria-hidden className={`${pillBase} w-44 ${className}`}>
        <span className="size-8 shrink-0 rounded-full bg-paper-2 motion-safe:animate-pulse" />
        <span className="h-2.5 flex-1 rounded-full bg-paper-2 motion-safe:animate-pulse" />
      </span>
    );
  }

  const link = "transition-colors hover:border-ink/35 hover:bg-paper focus-visible:border-ink/35";

  if (snapshot.phase === "unavailable") {
    return (
      <a
        href={discordProfileUrl(userId)}
        target="_blank"
        rel="noopener noreferrer"
        className={`${pillBase} ${link} text-ink-2 hover:text-ink ${className}`}
      >
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-paper">
          <SocialIcon platform="discord" className="size-3" />
        </span>
        <span>
          Find me on <span className="font-medium text-ink">Discord</span>
        </span>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }

  const { presence } = snapshot;
  const activity = summarizeActivity(presence);
  const line = activityLine(activity);
  return (
    <a
      href={discordProfileUrl(userId)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={accessibleSummary(presence, activity)}
      title={line ?? undefined}
      className={`${pillBase} ${link} text-ink-2 ${className}`}
    >
      <Avatar presence={presence} size={32} dotSize={11} ringClassName="ring-paper" placeholderClassName="bg-paper-2" />
      <span className="min-w-0 truncate">
        <span className="font-medium text-ink">{statusLabel(presence.discord_status)}</span> on Discord
        {line ? <span className="text-muted"> · {line}</span> : null}
      </span>
    </a>
  );
}

/* ------------------------------- Card ------------------------------- */

const cardBase = "block rounded-xl border border-paper/15 p-4";

function PresenceCard({ userId, snapshot, className }: { userId: string; snapshot: Snapshot; className: string }) {
  if (snapshot.phase === "loading") {
    return (
      <div aria-hidden className={`${cardBase} ${className}`}>
        <div className="flex items-center gap-3">
          <span className="size-12 shrink-0 rounded-full bg-paper/10 motion-safe:animate-pulse" />
          <span className="flex-1 space-y-2">
            <span className="block h-3 w-2/3 rounded-full bg-paper/10 motion-safe:animate-pulse" />
            <span className="block h-2.5 w-1/3 rounded-full bg-paper/10 motion-safe:animate-pulse" />
          </span>
        </div>
        <span className="mt-4 block h-2.5 w-1/2 rounded-full bg-paper/10 motion-safe:animate-pulse" />
      </div>
    );
  }

  const link = "group transition-colors hover:border-paper/35 hover:bg-paper/[0.04] focus-visible:border-paper/35";
  const corner = (
    <SocialIcon
      platform="discord"
      className="ml-auto size-4 shrink-0 self-start text-paper/35 transition-colors group-hover:text-paper"
    />
  );

  if (snapshot.phase === "unavailable") {
    return (
      <a href={discordProfileUrl(userId)} target="_blank" rel="noopener noreferrer" className={`${cardBase} ${link} ${className}`}>
        <span className="flex items-center gap-3">
          <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-paper/10 text-paper">
            <SocialIcon platform="discord" className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-[0.9375rem] font-medium text-paper">Discord</span>
            <span className="block text-[0.8125rem] text-paper/60">Find me there ↗</span>
          </span>
        </span>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }

  const { presence } = snapshot;
  const user = presence.discord_user;
  const activity = summarizeActivity(presence);
  const device = presence.discord_status === "offline" ? null : activeDevice(presence);

  return (
    <a
      href={discordProfileUrl(userId)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={accessibleSummary(presence, activity)}
      className={`${cardBase} ${link} ${className}`}
    >
      <span className="flex items-center gap-3">
        <Avatar presence={presence} size={48} dotSize={14} ringClassName="ring-ink" placeholderClassName="bg-paper/10" />
        <span className="min-w-0">
          <span className="block truncate text-[0.9375rem] font-medium leading-snug text-paper">{displayName(user)}</span>
          <span className="block truncate font-mono text-[0.75rem] text-paper/55">@{user.username}</span>
        </span>
        {corner}
      </span>
      <span className="mt-3 flex items-center gap-1.5 text-[0.8125rem] text-paper/75">
        {statusLabel(presence.discord_status)}
        {device ? <span className="text-paper/45">· on {device.toLowerCase()}</span> : null}
      </span>
      {activity ? <ActivityRow activity={activity} /> : null}
    </a>
  );
}

function ActivityRow({ activity }: { activity: ActivitySummary }) {
  const row = "mt-3 flex items-center gap-3 border-t border-paper/10 pt-3";

  if (activity.kind === "custom") {
    return (
      <span className={`${row} text-[0.8125rem] text-paper/80`}>
        {activity.emojiUrl ? <img src={activity.emojiUrl} width={16} height={16} alt="" className="size-4 shrink-0" /> : null}
        <span className="line-clamp-2 min-w-0 break-words">
          {activity.emoji ? `${activity.emoji} ` : ""}
          {activity.text}
        </span>
      </span>
    );
  }

  const image = activity.kind === "spotify" ? activity.art : activity.image;
  const eyebrow = activity.kind === "spotify" ? "Listening on Spotify" : activity.verb;
  const title = activity.kind === "spotify" ? activity.song : activity.name;
  const sub = activity.kind === "spotify" ? activity.artist : (activity.details ?? activity.state);

  return (
    <span className={row}>
      {image ? (
        <img
          src={image}
          width={40}
          height={40}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-10 shrink-0 rounded-md bg-paper/10 object-cover"
        />
      ) : (
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-md bg-paper/[0.07] text-paper/50">
          {activity.kind === "spotify" ? <NoteIcon /> : <PlayIcon />}
        </span>
      )}
      <span className="min-w-0">
        <span className="label block text-paper/45">{eyebrow}</span>
        <span className="mt-1 block truncate text-[0.875rem] leading-snug text-paper">{title}</span>
        {sub ? <span className="block truncate text-[0.8125rem] leading-snug text-paper/60">{sub}</span> : null}
      </span>
    </span>
  );
}

function NoteIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden>
      <path d="M9 17.5a3 3 0 1 1-2-2.83V5.2l12-2.2v12.5a3 3 0 1 1-2-2.83V7.4l-8 1.47v8.63Z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden>
      <path d="M8 5.6v12.8a.8.8 0 0 0 1.22.68l10.2-6.4a.8.8 0 0 0 0-1.36L9.22 4.92A.8.8 0 0 0 8 5.6Z" />
    </svg>
  );
}
