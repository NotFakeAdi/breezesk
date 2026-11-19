"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const STORAGE_KEY = "bsk:announcement";
const listeners = new Set<() => void>();
/** Fallback for browsers where storage is unavailable: hide for this visit only. */
let dismissedThisVisit: string | null = null;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function dismissedId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? dismissedThisVisit;
  } catch {
    return dismissedThisVisit;
  }
}

/**
 * Shows the announcement bar unless this reader dismissed this exact
 * announcement before (remembered in their browser; a new text shows again).
 */
export function AnnouncementGate({ id, children }: { id: string; children: ReactNode }) {
  const dismissed = useSyncExternalStore(
    subscribe,
    () => dismissedId() === id,
    () => false,
  );
  if (dismissed) return null;

  function dismiss() {
    dismissedThisVisit = id;
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* storage unavailable: hidden for this visit only */
    }
    listeners.forEach((notify) => notify());
  }

  return (
    <div className="bg-ink text-paper">
      <div className="container-page relative flex min-h-9 items-center justify-center py-2 pr-12 text-center text-[0.8125rem] leading-snug sm:pl-12">
        {children}
        <button
          type="button"
          aria-label="Dismiss announcement"
          onClick={dismiss}
          className="absolute right-[calc(var(--gutter)-0.5rem)] top-1/2 grid size-8 -translate-y-1/2 place-items-center text-paper/60 transition-colors hover:text-paper"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.4" aria-hidden>
            <path d="M1 1l10 10M11 1 1 11" />
          </svg>
        </button>
      </div>
    </div>
  );
}
