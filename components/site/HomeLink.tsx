"use client";

import Link from "next/link";
import type { ComponentProps, MouseEvent } from "react";

/**
 * The masthead link home. From any other page it navigates to the homepage,
 * which opens at the top. On the homepage itself a link to the current page
 * does nothing, so it scrolls back to the top instead.
 */
export function HomeLink({ onClick, ...props }: Omit<ComponentProps<typeof Link>, "href">) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0) return;
    // Let the browser open a new tab or window as usual.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (window.location.pathname !== "/") return;
    event.preventDefault();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  return <Link href="/" onClick={handleClick} {...props} />;
}
