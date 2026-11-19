"use client";

import { cx } from "@/components/admin/ui";
import { formatTime } from "../lib/format";
import type { SaveStatus } from "./autosave";

function describe(status: SaveStatus): { text: string; tone: "ok" | "muted" | "busy" | "warn" | "error"; title?: string } {
  switch (status.kind) {
    case "clean":
      return { text: "Saved", tone: "ok" };
    case "saved":
      return { text: `Saved ${formatTime(status.at)}`, tone: "ok" };
    case "dirty":
      return { text: "Unsaved changes", tone: "muted" };
    case "saving":
      return { text: "Saving…", tone: "busy" };
    case "retrying":
      return status.offline
        ? { text: "Offline — retrying", tone: "warn", title: "Your changes are kept here and will save when the connection returns." }
        : { text: "Save failed — retrying", tone: "warn", title: status.message };
    case "unauthorised":
      return { text: "Signed out — not saved", tone: "error", title: status.message };
    case "conflict":
      return { text: "Conflict — not saved", tone: "error", title: status.message };
    case "error":
      return { text: "Not saved", tone: "error", title: status.message };
  }
}

/**
 * Calm, always-visible save state for the top bar. `compact` keeps only the
 * coloured dot on very small screens (the text stays available to screen readers).
 */
export function SaveIndicator({ status, className, compact }: { status: SaveStatus; className?: string; compact?: boolean }) {
  const d = describe(status);
  return (
    <span
      role="status"
      aria-live="polite"
      title={d.title ?? d.text}
      className={cx("inline-flex min-w-0 items-center gap-1.5 font-sans text-xs", className)}
    >
      <span
        aria-hidden
        className={cx(
          "inline-block size-1.5 shrink-0 rounded-full",
          d.tone === "ok" && "bg-success",
          d.tone === "muted" && "bg-muted",
          d.tone === "busy" && "animate-pulse bg-ink",
          d.tone === "warn" && "bg-accent",
          d.tone === "error" && "bg-danger",
        )}
      />
      <span
        className={cx(
          "truncate",
          compact && "max-xs:sr-only",
          d.tone === "error" ? "text-danger" : d.tone === "warn" ? "text-accent" : "text-muted",
        )}
      >
        {d.text}
      </span>
    </span>
  );
}
