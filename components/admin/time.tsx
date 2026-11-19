"use client";

import { useSyncExternalStore } from "react";

/**
 * Dates in the CMS are shown in the editor's own time zone. The server
 * renders a UTC version (deterministic), then the browser re-renders with
 * the local zone right after hydration, without a mismatch warning.
 */

const noop = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/* A shared minute clock: relative times stay fresh, and render stays pure. 0 on the server. */
let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();
function subscribeNow(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
function useNow(): number {
  return useSyncExternalStore(
    subscribeNow,
    () => now || (now = Date.now()),
    () => 0,
  );
}

type Style = "date" | "datetime" | "time" | "relative" | "weekday";

const OPTIONS: Record<Exclude<Style, "relative">, Intl.DateTimeFormatOptions> = {
  date: { day: "numeric", month: "short", year: "numeric" },
  datetime: { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" },
  time: { hour: "2-digit", minute: "2-digit" },
  weekday: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
};

const rtf = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });

export function formatRelative(date: Date, now: number): string {
  const diff = date.getTime() - now;
  const abs = Math.abs(diff);
  const min = 60_000;
  const hour = 60 * min;
  const day = 24 * hour;
  if (abs < min) return diff < 0 ? "just now" : "in a moment";
  if (abs < hour) return rtf.format(Math.round(diff / min), "minute");
  if (abs < day) return rtf.format(Math.round(diff / hour), "hour");
  if (abs < 7 * day) return rtf.format(Math.round(diff / day), "day");
  if (abs < 30 * day) return rtf.format(Math.round(diff / (7 * day)), "week");
  if (abs < 365 * day) return rtf.format(Math.round(diff / (30 * day)), "month");
  return rtf.format(Math.round(diff / (365 * day)), "year");
}

export function formatDateTime(iso: string, style: Exclude<Style, "relative">, local = true): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-GB", { ...OPTIONS[style], ...(local ? {} : { timeZone: "UTC" }) });
}

/**
 * `<time>` element. `relative` renders "3 hours ago" with the absolute
 * date/time as a tooltip.
 */
export function LocalTime({
  iso,
  style = "date",
  className,
}: {
  iso: string | null | undefined;
  style?: Style;
  className?: string;
}) {
  const current = useNow();
  const isClient = current !== 0;
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const full = formatDateTime(iso, "datetime", isClient) + (isClient ? "" : " UTC");
  const text =
    style === "relative" ? (isClient ? formatRelative(d, current) : formatDateTime(iso, "date", false)) : formatDateTime(iso, style, isClient);
  return (
    <time dateTime={iso} title={full} className={className} suppressHydrationWarning>
      {text}
    </time>
  );
}

/** Today's date in the editor's zone, e.g. "Thursday 19 November 2026". Renders nothing on the server. */
export function Today({ className }: { className?: string }) {
  const isClient = useIsClient();
  if (!isClient) return <span className={className} aria-hidden />;
  return <span className={className}>{new Date().toLocaleDateString("en-GB", OPTIONS.weekday)}</span>;
}
