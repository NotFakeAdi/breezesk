"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { stepsFromReferrer, stepsToPreviousPage } from "./back";

function stepsBack(): number | null {
  const nav = (window as { navigation?: Navigation }).navigation;
  if (nav?.currentEntry && typeof nav.entries === "function") {
    const entries = nav.entries();
    return stepsToPreviousPage(
      entries.map((e) => e.url),
      nav.currentEntry.index,
      window.location.href,
    );
  }
  return stepsFromReferrer(document.referrer, window.location.href, window.history.length);
}

/**
 * Takes the reader back to the page they came from on this site, keeping
 * their place in it. When they arrived from somewhere else (or opened the
 * page in a new tab), it's an ordinary link to `fallbackHref` instead, which
 * is also what it is before the page's script has loaded.
 */
export function BackButton({ fallbackHref = "/", className = "" }: { fallbackHref?: string; className?: string }) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0) return;
    // Modifier clicks open the fallback in a new tab or window as usual.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const steps = stepsBack();
    if (steps === null) return;
    event.preventDefault();
    window.history.go(-steps);
  }

  return (
    <Link
      href={fallbackHref}
      onClick={handleClick}
      className={`label group/back -ml-1 inline-flex min-h-9 items-center gap-2 px-1 text-ink-2 transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="transition-transform duration-200 motion-safe:group-hover/back:-translate-x-0.5"
      >
        <path d="M19 12H5" />
        <path d="m11 18-6-6 6-6" />
      </svg>
      Back
    </Link>
  );
}
