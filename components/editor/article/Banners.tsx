"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/admin/ui";
import { Icon } from "../icons";
import type { SaveStatus } from "./autosave";

/** Blocking save problems that need the editor's attention, shown under the toolbar. */
export function SaveBanners({
  status,
  onReload,
  onOverwrite,
  onRetry,
}: {
  status: SaveStatus;
  onReload: () => void;
  onOverwrite: () => void;
  onRetry: () => void;
}) {
  if (status.kind === "conflict") {
    return (
      <Banner tone="error">
        <p className="min-w-0 flex-1">
          <strong className="font-semibold">Someone else changed this article</strong> (another tab or device). Autosave is paused so
          nothing is overwritten. Your version is still here.
        </p>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={onReload}>
            Reload latest
          </Button>
          <Button size="sm" variant="primary" onClick={onOverwrite}>
            Overwrite with my version
          </Button>
        </div>
      </Banner>
    );
  }
  if (status.kind === "unauthorised") {
    return (
      <Banner tone="error">
        <p className="min-w-0 flex-1">
          <strong className="font-semibold">Your session has expired.</strong> Sign in again in another tab — your changes are kept here
          and will save automatically once you are back.
        </p>
        <div className="flex shrink-0 flex-wrap gap-2">
          <a
            href="/admin/login"
            target="_blank"
            rel="noopener"
            className="inline-flex h-8 items-center gap-1.5 border border-ink px-3 font-sans text-[0.8125rem] font-medium hover:bg-ink hover:text-paper"
          >
            Sign in <Icon name="external" size={12} />
          </a>
          <Button size="sm" variant="primary" onClick={onRetry}>
            Retry now
          </Button>
        </div>
      </Banner>
    );
  }
  if (status.kind === "error") {
    return (
      <Banner tone="warning">
        <p className="min-w-0 flex-1">
          <strong className="font-semibold">Not saved:</strong> {status.message}
        </p>
      </Banner>
    );
  }
  return null;
}

function Banner({ tone, children }: { tone: "error" | "warning"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={
        "flex flex-col gap-3 border-b px-4 py-3 font-sans text-sm sm:flex-row sm:items-center sm:px-6 " +
        (tone === "error" ? "border-danger/40 bg-danger/5 text-ink" : "border-accent/40 bg-accent/5 text-ink")
      }
    >
      <Icon name="warning" className={tone === "error" ? "shrink-0 text-danger" : "shrink-0 text-accent"} />
      {children}
    </div>
  );
}
