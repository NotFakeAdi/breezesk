"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const onClient = () => true;
const onServer = () => false;

const localFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const utcFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

/**
 * A timestamp in the viewer's own time zone. The server renders UTC (it does
 * not know the reader's zone); the browser swaps in local time after hydration.
 */
export function LocalTime({ iso, className }: { iso: string; className?: string }) {
  const isClient = useSyncExternalStore(subscribe, onClient, onServer);
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return <span className={className}>—</span>;
  return (
    <time dateTime={iso} className={className} title={utcFormat.format(date) + " UTC"}>
      {isClient ? localFormat.format(date) : `${utcFormat.format(date)} UTC`}
    </time>
  );
}
