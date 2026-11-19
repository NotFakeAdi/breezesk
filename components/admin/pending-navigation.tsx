"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useTransition, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { cx } from "./ui";

/**
 * URL-driven filters (tabs, ranges, search) navigate inside a transition so
 * the current results stay on screen, dimmed, until the new ones arrive —
 * no skeleton flash, no layout jump.
 */

type Navigate = (href: string, options?: { replace?: boolean }) => void;
const PendingContext = createContext<{ pending: boolean; navigate: Navigate } | null>(null);

export function PendingNavigation({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const navigate = useCallback<Navigate>(
    (href, options) =>
      startTransition(() => {
        if (options?.replace) router.replace(href, { scroll: false });
        else router.push(href, { scroll: false });
      }),
    [router],
  );
  const value = useMemo(() => ({ pending, navigate }), [pending, navigate]);
  return <PendingContext value={value}>{children}</PendingContext>;
}

export function usePendingNavigation() {
  const ctx = useContext(PendingContext);
  if (!ctx) throw new Error("usePendingNavigation must be used inside <PendingNavigation>");
  return ctx;
}

/** A Link that navigates through the shared transition (modified clicks behave normally). */
export function PendingLink({ href, onClick, ...rest }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const { navigate } = usePendingNavigation();
  return (
    <Link
      href={href}
      scroll={false}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(href);
      }}
      {...rest}
    />
  );
}

/** Dims its content while a filter navigation is in flight. */
export function PendingRegion({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = usePendingNavigation();
  return (
    <div aria-busy={pending || undefined} className={cx("transition-opacity duration-200", pending && "pointer-events-none opacity-45", className)}>
      {children}
    </div>
  );
}

/** Small "Updating…" indicator for filter rows. */
export function PendingIndicator({ className }: { className?: string }) {
  const { pending } = usePendingNavigation();
  return (
    <span role="status" aria-live="polite" className={cx("meta", className)}>
      {pending ? "Updating…" : ""}
    </span>
  );
}
