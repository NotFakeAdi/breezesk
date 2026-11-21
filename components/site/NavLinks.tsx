"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavLink } from "@/lib/public/site";

/** The trading journal is a different kind of page (records, not articles), so its menu link looks different. */
export const isTradingJournal = (href: string) => href === "/journal" || href.startsWith("/journal/");

/** Small rising-bars mark shown before the trading journal link. */
export function JournalMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden className={`inline-block size-[0.8em] ${className}`} fill="currentColor">
      <rect x="0.5" y="7" width="2.5" height="4.5" />
      <rect x="4.75" y="4" width="2.5" height="7.5" />
      <rect x="9" y="0.5" width="2.5" height="11" />
    </svg>
  );
}

/** Navigation list. `activePath` null renders without highlighting (static shell). */
export function NavLinksView({ links, activePath }: { links: NavLink[]; activePath: string | null }) {
  const isActive = (href: string) => !!activePath && href !== "/" && (activePath === href || activePath.startsWith(`${href}/`));
  const sections = links.filter((l) => !isTradingJournal(l.href));
  const journal = links.find((l) => isTradingJournal(l.href));
  return (
    <div className="flex min-w-0 items-center gap-x-5 xl:gap-x-8">
      <ul className="flex min-w-0 items-center gap-x-5 overflow-x-auto xl:gap-x-8 [scrollbar-width:none]">
        {sections.map((link) => {
          const active = isActive(link.href);
          const external = /^https?:/.test(link.href);
          return (
            <li key={link.href + link.label} className="shrink-0">
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className={`label relative py-2 transition-colors hover:text-accent ${
                  active ? "text-ink after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:bg-ink" : "text-ink-2"
                }`}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
      {journal ? (
        // Kept outside the scrolling list so it is never cut off: the one link that is records, not articles.
        <Link
          href={journal.href}
          aria-current={isActive(journal.href) ? "page" : undefined}
          className={`label inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-ink bg-accent px-3 py-1.5 text-white shadow-[3px_3px_0_0_rgb(17_17_16)] transition-[transform,box-shadow] hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_0_rgb(17_17_16)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0_0_rgb(17_17_16)] ${
            isActive(journal.href) ? "ring-2 ring-accent/30" : ""
          }`}
        >
          <JournalMark />
          {journal.label}
        </Link>
      ) : null}
    </div>
  );
}

/** Highlights the current section. Must be rendered inside <Suspense> (reads the URL). */
export function NavLinks({ links }: { links: NavLink[] }) {
  const pathname = usePathname();
  return <NavLinksView links={links} activePath={pathname} />;
}
