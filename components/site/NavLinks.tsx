"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavLink } from "@/lib/public/site";

/** Navigation list. `activePath` null renders without highlighting (static shell). */
export function NavLinksView({ links, activePath }: { links: NavLink[]; activePath: string | null }) {
  return (
    <ul className="flex min-w-0 items-center gap-x-6 overflow-x-auto xl:gap-x-8 [scrollbar-width:none]">
      {links.map((link) => {
        const active = !!activePath && link.href !== "/" && (activePath === link.href || activePath.startsWith(`${link.href}/`));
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
  );
}

/** Highlights the current section. Must be rendered inside <Suspense> (reads the URL). */
export function NavLinks({ links }: { links: NavLink[] }) {
  const pathname = usePathname();
  return <NavLinksView links={links} activePath={pathname} />;
}
