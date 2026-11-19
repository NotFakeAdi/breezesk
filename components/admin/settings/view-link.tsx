"use client";

import { buttonClass } from "@/components/admin/ui";

/** "View … ↗" link to the public site, opened in a new tab. */
export function ViewOnSiteLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
      {children}
      <span aria-hidden>↗</span>
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
